import { createClient } from "@supabase/supabase-js"
import { createClient as createServerClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"
import bcrypt from "bcryptjs"

export async function POST(request: NextRequest) {
  try {
    const { currentPassword, newPassword } = await request.json()

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { error: "Current password and new password are required" },
        { status: 400 }
      )
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "New password must be at least 6 characters" },
        { status: 400 }
      )
    }

    // Get the current user from the session
    const supabase = await createServerClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()

    if (userError || !user) {
      return NextResponse.json(
        { error: "You must be logged in to change your password" },
        { status: 401 }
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

    // Get the student's current password hash from the users table
    const { data: studentData, error: queryError } = await supabaseAdmin
      .from("users")
      .select("id, password, student_id")
      .eq("id", user.id)
      .single()

    if (queryError || !studentData) {
      return NextResponse.json(
        { error: "Failed to find user record" },
        { status: 500 }
      )
    }

    // Verify the current password
    if (!studentData.password) {
      return NextResponse.json(
        { error: "No password set for this account" },
        { status: 400 }
      )
    }

    const passwordMatch = await bcrypt.compare(currentPassword, studentData.password)
    if (!passwordMatch) {
      return NextResponse.json(
        { error: "Current password is incorrect" },
        { status: 401 }
      )
    }

    // Hash the new password
    const saltRounds = 10
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds)

    // Update the password in the users table (for student login)
    const { error: updateError } = await supabaseAdmin
      .from("users")
      .update({ 
        password: hashedPassword,
        password_changed: true 
      })
      .eq("id", user.id)

    if (updateError) {
      console.error("[v0] Failed to update users table:", updateError)
      return NextResponse.json(
        { error: "Failed to update password" },
        { status: 500 }
      )
    }

    // Also update the Supabase Auth password for the placeholder email
    if (studentData.student_id) {
      const authEmail = `${studentData.student_id.toLowerCase()}@noreply.hudsonschools.local`
      
      // Get the auth user by email and update password
      const { data: authUsers } = await supabaseAdmin.auth.admin.listUsers()
      const authUser = authUsers?.users?.find(u => u.email === authEmail)
      
      if (authUser) {
        const { error: authUpdateError } = await supabaseAdmin.auth.admin.updateUserById(
          authUser.id,
          { password: newPassword }
        )
        
        if (authUpdateError) {
          console.error("[v0] Failed to update Supabase Auth password:", authUpdateError)
          // Don't fail the whole operation - the users table password is already updated
        }
      }
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("[v0] Password change error:", error)
    return NextResponse.json(
      { error: "An unexpected error occurred" },
      { status: 500 }
    )
  }
}
