"use client"

import { createClient } from "@/lib/supabase/client"

export interface StudentResultRow {
  subject_name: string
  ca1: number | null
  ca2: number | null
  exam: number | null
  total: number | null
  grade: string
  remark: string
}

export interface StudentResultData {
  reportCardId: string
  studentName: string
  className: string
  sessionName: string
  term: string
  /** Position in class by average score — 1 = highest. */
  position: number | null
  /** How many pupils were ranked, for the "out of N" caption. */
  totalRanked: number | null
  totalStudents: number | null
  attendance: number | null
  attendanceTotal: number | null
  headTeacherRemark: string | null
  teacherRemark: string | null
  traitRatings: Record<string, number> | null
  classTraits: any | null
  nextTermBegins: string | null
  fees: string | null
  scores: StudentResultRow[]
}

/**
 * Single entry point — fetches access status + all approved report cards
 * via the server-side API route which uses the service role key (bypasses RLS).
 */
export async function fetchResultsFromAPI(): Promise<{
  access: "ok" | "unpaid" | "not_approved" | "no_class" | "error"
  results: StudentResultData[]
}> {
  try {
    const res = await fetch("/api/student/results")
    if (!res.ok) {
      return { access: "error", results: [] }
    }
    const data = await res.json()
    return {
      access: data.access ?? "error",
      results: (data.results ?? []).map((r: any) => ({
        ...r,
        studentName: "",
      })),
    }
  } catch {
    return { access: "error", results: [] }
  }
}

/** Backward-compat: checks access via the API route */
export async function checkResultAccess(_studentId: string): Promise<{
  canView: boolean
  reason: "no_class" | "unpaid" | "not_approved" | "ok"
}> {
  const { access } = await fetchResultsFromAPI()
  const reason =
    access === "ok" ? "ok"
    : access === "no_class" ? "no_class"
    : access === "unpaid" ? "unpaid"
    : "not_approved"
  return { canView: access === "ok", reason }
}

/** Backward-compat: fetches results via the API route */
export async function fetchStudentResults(_studentId: string): Promise<StudentResultData[]> {
  const { results } = await fetchResultsFromAPI()
  return results
}

/** Fetches fee info for the student's active class (used on the fees page) */
export async function fetchClassFee(studentId: string): Promise<{
  amount: number | null
  fee_type: string | null
  class_name: string | null
} | null> {
  const supabase = createClient()

  const { data: enrollment } = await supabase
    .from("student_enrollments")
    .select("class_id, academic_session_id, classes:class_id(class_name)")
    .eq("student_id", studentId)
    .eq("status", "active")
    .maybeSingle()

  if (!enrollment?.class_id) return null

  const classData = enrollment.classes as unknown as { class_name: string } | null

  const { data: fee } = await supabase
    .from("fees")
    .select("amount, fee_type")
    .eq("class_id", enrollment.class_id)
    .eq("academic_session_id", enrollment.academic_session_id)
    .maybeSingle()

  if (!fee) return null

  return {
    amount: fee.amount,
    fee_type: fee.fee_type,
    class_name: classData?.class_name ?? null,
  }
}
