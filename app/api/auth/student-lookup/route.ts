import { createClient } from "@supabase/supabase-js"
import { NextRequest, NextResponse } from "next/server"
import bcrypt from "bcryptjs"

export async function POST(request: NextRequest) {
  try {
    const { studentId, password } = await request.json()

    if (!studentId || !password) {
      return NextResponse.json(
        { error: "Student ID and password are required" },
        { status: 400 }
      )
    }

    // Create admin client with service role to bypass RLS
    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    )

    // Query student by student_id
    const { data: studentData, error: queryError } = await supabaseAdmin
      .from("users")
      .select("id, full_name, student_id, password, account_status, role, email")
      .eq("student_id", studentId.toUpperCase())
      .eq("role", "student")
      .limit(1)

    if (queryError) {
      console.error("[v0] Query error:", queryError)
      return NextResponse.json(
        { error: "Failed to query student record" },
        { status: 500 }
      )
    }

    if (!studentData || studentData.length === 0) {
      return NextResponse.json(
        { error: "Invalid Student ID or password" },
        { status: 401 }
      )
    }

    const student = studentData[0]

    // Check account status
    if (student.account_status === "pending" || student.account_status === "suspended") {
      return NextResponse.json(
        { 
          error: "Account status requires attention",
          status: student.account_status,
          redirectTo: "/account-status"
        },
        { status: 403 }
      )
    }

    // Verify password using bcrypt
    if (!student.password) {
      return NextResponse.json(
        { error: "Invalid Student ID or password" },
        { status: 401 }
      )
    }

    const passwordMatch = await bcrypt.compare(password, student.password)
    
    if (!passwordMatch) {
      return NextResponse.json(
        { error: "Invalid Student ID or password" },
        { status: 401 }
      )
    }

    // Return the placeholder auth email so the client can create a Supabase session
    const authEmail = `${student.student_id.toLowerCase()}@noreply.hudsonschools.local`

    return NextResponse.json({
      success: true,
      auth_email: authEmail,
      student: {
        id: student.id,
        full_name: student.full_name,
        student_id: student.student_id,
        email: student.email,
        role: student.role
      }
    })
  } catch (error) {
    console.error("[v0] API error:", error)
    return NextResponse.json(
      { error: "An unexpected error occurred" },
      { status: 500 }
    )
  }
}
