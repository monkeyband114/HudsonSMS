import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

export async function PATCH(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ error: "Server misconfiguration" }, { status: 500 })
    }

    const { studentId, fee_status } = await request.json()

    if (!studentId || !fee_status) {
      return NextResponse.json({ error: "Missing studentId or fee_status" }, { status: 400 })
    }

    if (!["paid", "unpaid"].includes(fee_status)) {
      return NextResponse.json({ error: "Invalid fee_status value" }, { status: 400 })
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { error } = await supabase
      .from("users")
      .update({ fee_status })
      .eq("id", studentId)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to update fee status" }, { status: 500 })
  }
}

export async function GET(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ error: "Server misconfiguration" }, { status: 500 })
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    })

    // Always fetch ALL students by role — enrollment filtering is done elsewhere
    const { data: students, error: studentError } = await supabase
      .from("users")
      .select("id, full_name, email, student_id, admission_number, phone, account_status, fee_status, profile_completed, role, created_at")
      .eq("role", "student")
      .order("full_name", { ascending: true })

    if (studentError) {
      return NextResponse.json({ error: studentError.message }, { status: 500 })
    }

    return NextResponse.json({ students: students || [] })
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch students" }, { status: 500 })
  }
}
