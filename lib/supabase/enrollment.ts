import { createClient } from "./server"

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

/**
 * Get enrollments from a previous session (from the old student_enrollments table)
 */
export async function getPreviousSessionEnrollments(previousSessionId: string) {
  const supabase = await createClient()

  // Query the OLD student_enrollments table where the actual data is
  const { data, error } = await supabase
    .from("student_enrollments")
    .select("student_id, class_id")
    .eq("academic_session_id", previousSessionId)
    .eq("status", "active")

  if (error) {
    throw new Error(`Failed to fetch previous session enrollments: ${error.message}`)
  }

  return data || []
}

/**
 * Promote students from previous session to new session
 * Copies all enrollments from one session to another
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

  const { error } = await supabase
    .from("student_enrollments_v2")
    .insert(newEnrollments, { ignoreDuplicates: false })

  if (error) {
    throw new Error(`Failed to promote students: ${error.message}`)
  }

  return {
    success: true,
    promotedCount: newEnrollments.length,
    message: `Successfully promoted ${newEnrollments.length} students to new session`,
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
