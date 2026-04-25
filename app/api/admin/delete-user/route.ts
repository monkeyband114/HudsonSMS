import { createClient } from "@supabase/supabase-js"
import { createClient as createServerClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { userId } = await request.json()

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
    }

    // First verify the requester is an admin
    const supabase = await createServerClient()
    const { data: { user: currentUser } } = await supabase.auth.getUser()

    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Check if current user is admin (check users table for role)
    const { data: adminCheck } = await supabase
      .from("users")
      .select("id, role")
      .eq("id", currentUser.id)
      .eq("role", "admin")
      .single()

    if (!adminCheck) {
      return NextResponse.json({ error: "Unauthorized - Admin access required" }, { status: 403 })
    }

    // Create admin client with service role key to delete from auth.users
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

    // Delete related records first (enrollments, attendance, scores, etc.)
    // The cascade delete should handle most, but we'll be explicit

    // Delete from student_enrollments
    await supabaseAdmin
      .from("student_enrollments")
      .delete()
      .eq("student_id", userId)

    // Delete from subject_enrollments
    await supabaseAdmin
      .from("subject_enrollments")
      .delete()
      .eq("student_id", userId)

    // Delete from attendance
    await supabaseAdmin
      .from("attendance")
      .delete()
      .eq("student_id", userId)

    // Delete from student_scores
    await supabaseAdmin
      .from("student_scores")
      .delete()
      .eq("student_id", userId)

    // Delete from assignment_submissions
    await supabaseAdmin
      .from("assignment_submissions")
      .delete()
      .eq("student_id", userId)

    // Delete teacher assignments if this is a teacher
    await supabaseAdmin
      .from("teacher_class_assignments")
      .delete()
      .eq("teacher_id", userId)

    await supabaseAdmin
      .from("teacher_subject_assignments")
      .delete()
      .eq("teacher_id", userId)

    // Delete assignments created by this teacher
    await supabaseAdmin
      .from("assignments")
      .delete()
      .eq("teacher_id", userId)

    // Delete from public.users table
    const { error: deleteUserError } = await supabaseAdmin
      .from("users")
      .delete()
      .eq("id", userId)

    if (deleteUserError) {
      console.error("Error deleting from users table:", deleteUserError)
      return NextResponse.json({ error: "Failed to delete user data" }, { status: 500 })
    }

    // Delete from auth.users using admin API
    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(userId)

    if (authError) {
      console.error("Error deleting auth user:", authError)
      // User data is already deleted, but auth user remains
      // This is still a partial success
      return NextResponse.json({ 
        warning: "User data deleted but auth account may remain. User can re-register with the same email.",
        partialSuccess: true 
      }, { status: 200 })
    }

    return NextResponse.json({ success: true, message: "User completely deleted" })

  } catch (error) {
    console.error("Delete user error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
