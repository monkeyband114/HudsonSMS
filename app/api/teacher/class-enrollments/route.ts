import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

export async function GET(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ error: "Server misconfiguration" }, { status: 500 })
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { searchParams } = new URL(request.url)
    const classId = searchParams.get("classId")
    const sessionId = searchParams.get("sessionId")

    if (!classId || !sessionId) {
      return NextResponse.json({ error: "Missing classId or sessionId" }, { status: 400 })
    }

    // Try new table first (student_enrollments_v2)
    const { data: newEnrollments, error: newError } = await supabase
      .from("student_enrollments_v2")
      .select(
        `
        id,
        student_id,
        class_id,
        session_id,
        users:student_id (
          id,
          full_name,
          email,
          admission_number,
          student_id,
          account_status,
          fee_status
        )
      `
      )
      .eq("class_id", classId)
      .eq("session_id", sessionId)

    let enrollments: any[] = []

    if (newEnrollments && newEnrollments.length > 0) {
      // Use new table data
      enrollments = newEnrollments.map((enrollment: any) => ({
        id: enrollment.id,
        student_id: enrollment.student_id,
        class_id: enrollment.class_id,
        session_id: enrollment.session_id,
        students: enrollment.users,
      }))
    } else {
      // Fall back to old table for archived sessions
      const { data: oldEnrollments, error: oldError } = await supabase
        .from("student_enrollments")
        .select(
          `
          id,
          student_id,
          class_id,
          academic_session_id,
          users:student_id (
            id,
            full_name,
            email,
            admission_number,
            student_id,
            account_status,
            fee_status
          )
        `
        )
        .eq("class_id", classId)
        .eq("academic_session_id", sessionId)
        .eq("status", "active")

      if (oldError) {
        console.error("[v0] Error fetching old enrollments:", oldError)
      }

      enrollments = (oldEnrollments || []).map((enrollment: any) => ({
        id: enrollment.id,
        student_id: enrollment.student_id,
        class_id: enrollment.class_id,
        session_id: enrollment.academic_session_id,
        students: enrollment.users,
      }))
    }

    return NextResponse.json({ enrollments })
  } catch (error: any) {
    console.error("[v0] Error in class-enrollments API:", error)
    return NextResponse.json({ error: "Failed to fetch enrollments" }, { status: 500 })
  }
}

