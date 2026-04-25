import { NextResponse } from "next/server"
import { createClient as createServerClient } from "@/lib/supabase/server"
import { createClient } from "@supabase/supabase-js"

export async function GET() {
  try {
    // Use the server client to get the authenticated user
    const supabase = await createServerClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Use service role to bypass RLS for reading class/teacher/subject data
    const serviceSupabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    // 1. Get student's active enrollment
    const { data: enrollment } = await serviceSupabase
      .from("student_enrollments_v2")
      .select(`
        class_id,
        session_id,
        classes:class_id (id, class_name, description),
        academic_sessions:session_id (id, session_name, term, start_date, end_date)
      `)
      .eq("student_id", user.id)
      .maybeSingle()

    if (!enrollment) {
      return NextResponse.json({ enrollment: null, classTeachers: [], subjects: [], subjectCount: 0 })
    }

    const classId = enrollment.class_id

    // 2. Get ALL teachers assigned to this class (not just is_class_teacher)
    const { data: teacherAssignments } = await serviceSupabase
      .from("teacher_class_assignments")
      .select(`
        teacher_id,
        is_class_teacher,
        users:teacher_id (id, full_name, email, phone, profile_photo_url)
      `)
      .eq("class_id", classId)

    const classTeachers = (teacherAssignments || []).map((ta: any) => ({
      id: ta.users?.id,
      full_name: ta.users?.full_name,
      email: ta.users?.email,
      phone: ta.users?.phone,
      profile_photo_url: ta.users?.profile_photo_url,
      is_class_teacher: ta.is_class_teacher ?? false,
    }))
    // Sort: class teachers first
    classTeachers.sort((a: any, b: any) => (b.is_class_teacher ? 1 : 0) - (a.is_class_teacher ? 1 : 0))

    // 3. Get subjects for this class via class_subjects, joined to subjects and teacher
    const { data: classSubjects } = await serviceSupabase
      .from("class_subjects")
      .select(`
        subject_id,
        teacher_id,
        subjects:subject_id (id, subject_name),
        users:teacher_id (full_name)
      `)
      .eq("class_id", classId)

    const subjects = (classSubjects || []).map((cs: any) => ({
      id: cs.subjects?.id,
      subject_name: cs.subjects?.subject_name,
      teacher_name: cs.users?.full_name ?? null,
      teacher_id: cs.teacher_id ?? null,
    }))

    return NextResponse.json({
      enrollment,
      classTeachers,
      subjects,
      subjectCount: subjects.length,
    })
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to fetch class info" }, { status: 500 })
  }
}
