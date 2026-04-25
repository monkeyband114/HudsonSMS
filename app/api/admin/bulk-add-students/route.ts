import { createClient } from "@supabase/supabase-js"
import { NextRequest, NextResponse } from "next/server"
import bcrypt from "bcryptjs"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const studentNames = body.studentNames || body.students

    if (!studentNames || !Array.isArray(studentNames) || studentNames.length === 0) {
      return NextResponse.json(
        { error: "Invalid students data. Please provide an array of student names." },
        { status: 400 }
      )
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    )

    // Get the highest student ID to generate next sequence
    const { data: lastStudent } = await supabase
      .from("users")
      .select("student_id")
      .eq("role", "student")
      .like("student_id", "HGS-%")
      .order("student_id", { ascending: false })
      .limit(1)

    let nextNumber = 1
    if (lastStudent && lastStudent.length > 0 && lastStudent[0].student_id) {
      const lastId = lastStudent[0].student_id
      const match = lastId.match(/HGS-(\d+)/)
      if (match) {
        nextNumber = parseInt(match[1]) + 1
      }
    }

    const results = {
      success: [] as any[],
      failed: [] as any[]
    }

    const defaultPassword = "firststep123"
    const hashedPassword = await bcrypt.hash(defaultPassword, 10)

    for (let i = 0; i < studentNames.length; i++) {
      const fullName = studentNames[i].trim()

      if (!fullName) {
        results.failed.push({ name: fullName, error: "Empty student name" })
        continue
      }

      try {
        const studentId = `HGS-${String(nextNumber + i).padStart(4, "0")}`

        // The users table has a FK constraint to auth.users(id), so we must
        // create an auth entry. Using admin.createUser with email_confirm: true
        // does NOT send any email — it bypasses the email flow entirely.
        // The placeholder email is never used for login.
        const placeholderEmail = `${studentId.toLowerCase()}@noreply.hudsonschools.local`

        const { data: authData, error: authError } = await supabase.auth.admin.createUser({
          email: placeholderEmail,
          password: defaultPassword,
          email_confirm: true, // auto-confirm, no email sent
          user_metadata: { role: "student", full_name: fullName }
        })

        if (authError || !authData?.user) {
          throw new Error(authError?.message || "Failed to create auth entry")
        }

        // The users table has a trigger that auto-inserts a row when auth.users
        // gets a new entry. Use upsert so we update that auto-created row with
        // the correct student data rather than failing with a duplicate key error.
        const { error: userError } = await supabase
          .from("users")
          .upsert({
            id: authData.user.id,
            full_name: fullName,
            student_id: studentId,
            role: "student",
            password: hashedPassword,
            email: placeholderEmail,
            account_status: "active",
            profile_completed: false,
            password_changed: false
          }, { onConflict: "id" })

        if (userError) {
          // Clean up the auth user if profile insert fails
          await supabase.auth.admin.deleteUser(authData.user.id)
          throw new Error(userError.message)
        }

        results.success.push({ fullName, studentId, password: defaultPassword })
      } catch (error: any) {
        results.failed.push({
          name: fullName,
          error: error.message || "Failed to create student"
        })
      }
    }

    return NextResponse.json({
      total: studentNames.length,
      created: results.success.length,
      failed: results.failed.length,
      details: results.success.map(r => ({
        full_name: r.fullName,
        student_id: r.studentId,
        temporary_password: r.password,
        note: "Student logs in with Student ID and this password. Email can be added later."
      })),
      errors: results.failed.length > 0 ? results.failed : undefined
    })
  } catch (error: any) {
    console.error("[v0] Bulk add students error:", error)
    return NextResponse.json(
      { error: error.message || "Failed to bulk add students" },
      { status: 500 }
    )
  }
}
