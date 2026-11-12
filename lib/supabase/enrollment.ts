import { createClient } from "./server"
import { fetchAllRows } from "./paginate"

/**
 * Create an enrollment for a student in a class for a specific session
 */
export async function enrollStudent(
  studentId: string,
  classId: string,
  sessionId: string
) {
  const supabase = await createClient()

  // Check if enrollment already exists
  const { data: existingEnrollment } = await supabase
    .from("student_enrollments_v2")
    .select("id")
    .eq("student_id", studentId)
    .eq("class_id", classId)
    .eq("session_id", sessionId)
    .maybeSingle()

  if (existingEnrollment) {
    return { success: true, message: "Already enrolled" }
  }

  // Create new enrollment
  const { error } = await supabase
    .from("student_enrollments_v2")
    .insert({
      student_id: studentId,
      class_id: classId,
      session_id: sessionId,
    })

  if (error) {
    throw new Error(`Failed to enroll student: ${error.message}`)
  }

  return { success: true, message: "Student enrolled successfully" }
}

/**
 * Get all enrollments for a session
 */
export async function getSessionEnrollments(sessionId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("student_enrollments_v2")
    .select("student_id, class_id, session_id")
    .eq("session_id", sessionId)

  if (error) {
    throw new Error(`Failed to fetch enrollments: ${error.message}`)
  }

  return data || []
}

interface EnrollmentRow {
  student_id: string
  class_id: string
}

/**
 * Get the enrollments of a previous session.
 * Current enrollments live in student_enrollments_v2; the legacy
 * student_enrollments table is only consulted for sessions that predate it.
 */
export async function getPreviousSessionEnrollments(previousSessionId: string): Promise<EnrollmentRow[]> {
  const supabase = await createClient()

  const current = await fetchAllRows<EnrollmentRow>((from, to) =>
    supabase
      .from("student_enrollments_v2")
      .select("student_id, class_id")
      .eq("session_id", previousSessionId)
      .order("id")
      .range(from, to)
  )
  if (current.error) {
    throw new Error(`Failed to fetch previous session enrollments: ${current.error}`)
  }
  if (current.data.length > 0) return current.data

  const legacy = await fetchAllRows<EnrollmentRow>((from, to) =>
    supabase
      .from("student_enrollments")
      .select("student_id, class_id")
      .eq("academic_session_id", previousSessionId)
      .eq("status", "active")
      .order("id")
      .range(from, to)
  )
  if (legacy.error) {
    throw new Error(`Failed to fetch previous session enrollments: ${legacy.error}`)
  }
  return legacy.data
}

/**
 * Promote students from previous session to new session
 * Copies all enrollments from one session to another (same class).
 * Students already enrolled in the new session are left untouched, so
 * running it twice is safe.
 */
export async function promoteStudentsToNewSession(
  previousSessionId: string,
  newSessionId: string
) {
  const supabase = await createClient()

  // Get all enrollments from the previous session
  const previousEnrollments = await getPreviousSessionEnrollments(previousSessionId)

  if (previousEnrollments.length === 0) {
    return { success: true, promotedCount: 0, message: "No enrollments found in previous session" }
  }

  // Create enrollments for the new session
  const newEnrollments = previousEnrollments.map((enrollment) => ({
    student_id: enrollment.student_id,
    class_id: enrollment.class_id,
    session_id: newSessionId,
  }))

  // UNIQUE(student_id, session_id): skip students who already have a class this session
  const { data: inserted, error } = await supabase
    .from("student_enrollments_v2")
    .upsert(newEnrollments, { onConflict: "student_id,session_id", ignoreDuplicates: true })
    .select("id")

  if (error) {
    throw new Error(`Failed to promote students: ${error.message}`)
  }

  const promotedCount = inserted?.length ?? 0
  const skipped = newEnrollments.length - promotedCount
  return {
    success: true,
    promotedCount,
    message:
      `Successfully promoted ${promotedCount} students to new session` +
      (skipped > 0 ? ` (${skipped} were already enrolled and were left unchanged)` : ""),
  }
}

/**
 * Remove a student enrollment
 */
export async function removeEnrollment(enrollmentId: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from("student_enrollments_v2")
    .delete()
    .eq("id", enrollmentId)

  if (error) {
    throw new Error(`Failed to remove enrollment: ${error.message}`)
  }

  return { success: true, message: "Enrollment removed successfully" }
}

/**
 * Get total student count for a class in a session
 */
export async function getClassStudentCount(classId: string, sessionId: string) {
  const supabase = await createClient()

  const { count, error } = await supabase
    .from("student_enrollments_v2")
    .select("*", { count: "exact", head: true })
    .eq("class_id", classId)
    .eq("session_id", sessionId)

  if (error) {
    throw new Error(`Failed to get student count: ${error.message}`)
  }

  return count || 0
}
