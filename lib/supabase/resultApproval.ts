import { createClient } from "@/lib/supabase/client"
import { generateHeadTeacherRemark as buildHeadTeacherRemark } from "@/lib/remarks"

export type ApprovalStatus = "draft" | "pending_review" | "approved"

export interface SubjectScore {
  subjectId: string
  subjectName: string
  ca1: number | null
  ca2: number | null
  exam: number | null
  total: number | null
}

export interface PendingReportCard {
  id: string
  student_id: string
  class_id: string
  /** DB column is academic_session_id */
  session_id: string
  academic_session_id?: string
  term: string
  status: ApprovalStatus
  head_teacher_remark: string | null
  is_approved: boolean
  total_score: number | null
  average_score: number | null
  class_position: number | null
  attendance_present: number | null
  attendance_total: number | null
  next_term_begins: string | null
  fees: string | null
  signature_url: string | null
  trait_ratings: Record<string, number> | null
  class_traits: string[] | null
  /** class_teacher_remark in DB, aliased as teacher_remark for UI */
  teacher_remark: string | null
  class_teacher_remark?: string | null
  created_at: string
  updated_at: string
  // joined
  student?: {
    id: string
    full_name: string
    admission_number: string | null
    student_id: string | null
    gender: string | null
    date_of_birth: string | null
  }
  class?: {
    id: string
    class_name: string
  }
  session?: {
    id: string
    session_name: string
    term: string
  }
  // enriched
  subjectScores?: SubjectScore[]
}

const CARD_SELECT = `
  *,
  student:users!primary_report_cards_student_id_fkey(id, full_name, admission_number, student_id, gender, date_of_birth),
  class:classes!primary_report_cards_class_id_fkey(id, class_name),
  session:academic_sessions(id, session_name, term)
`

async function enrichWithScores(cards: PendingReportCard[]): Promise<PendingReportCard[]> {
  if (!cards.length) return cards
  const supabase = createClient()

  // Gather unique class_ids to fetch subjects
  const classIds = [...new Set(cards.map((c) => c.class_id))]
  const { data: classSubjects } = await supabase
    .from("class_subjects")
    .select("class_id, subject_id, subjects(id, subject_name)")
    .in("class_id", classIds)

  // Gather all student_ids
  const studentIds = cards.map((c) => c.student_id)

  // Fetch scores
  const { data: scores } = await supabase
    .from("student_scores")
    .select("student_id, subject_id, ca1, ca2, exam, class_id")
    .in("student_id", studentIds)

  return cards.map((card) => {
    const subjectsForClass = (classSubjects ?? []).filter((cs) => cs.class_id === card.class_id)
    const subjectScores: SubjectScore[] = subjectsForClass.map((cs) => {
      const subject = cs.subjects as { id: string; subject_name: string } | null
      const score = (scores ?? []).find(
        (s) => s.student_id === card.student_id && s.subject_id === cs.subject_id && s.class_id === card.class_id
      )
      const ca1 = score?.ca1 ?? null
      const ca2 = score?.ca2 ?? null
      const exam = score?.exam ?? null
      const total = ca1 !== null && ca2 !== null && exam !== null
        ? Number(ca1) + Number(ca2) + Number(exam)
        : null
      return {
        subjectId: cs.subject_id,
        subjectName: subject?.subject_name ?? "Unknown",
        ca1, ca2, exam, total,
      }
    })
    // Normalise teacher_remark so the panel always reads from the same field
    const teacher_remark = (card as any).class_teacher_remark ?? card.teacher_remark ?? null
    return { ...card, subjectScores, teacher_remark }
  })
}

export async function fetchPendingReportCards(): Promise<PendingReportCard[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from("primary_report_cards")
    .select(CARD_SELECT)
    .eq("status", "pending_review")
    .order("updated_at", { ascending: false })

  if (error) {
    console.error("[resultApproval] fetchPendingReportCards error:", error)
    return []
  }
  const cards = (data ?? []) as PendingReportCard[]
  return enrichWithScores(cards)
}

export async function fetchApprovedReportCards(): Promise<PendingReportCard[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from("primary_report_cards")
    .select(CARD_SELECT)
    .eq("status", "approved")
    .order("updated_at", { ascending: false })

  if (error) {
    console.error("[resultApproval] fetchApprovedReportCards error:", error)
    return []
  }
  const cards = (data ?? []) as PendingReportCard[]
  return enrichWithScores(cards)
}

export async function saveHeadTeacherRemark(
  cardId: string,
  remark: string
): Promise<{ error: string | null }> {
  const supabase = createClient()
  const { error } = await supabase
    .from("primary_report_cards")
    .update({ head_teacher_remark: remark, updated_at: new Date().toISOString() })
    .eq("id", cardId)
  if (error) return { error: error.message }
  return { error: null }
}

export async function approveReportCard(
  cardId: string,
  headTeacherRemark: string
): Promise<{ error: string | null }> {
  const supabase = createClient()
  const { error } = await supabase
    .from("primary_report_cards")
    .update({
      status: "approved",
      is_approved: true,
      head_teacher_remark: headTeacherRemark,
      updated_at: new Date().toISOString(),
    })
    .eq("id", cardId)
  if (error) return { error: error.message }
  return { error: null }
}

/**
 * Send back to teacher: status = 'draft' so the teacher can edit and resubmit.
 * head_teacher_remark stores the admin's reason so the teacher sees it.
 */
export async function rejectReportCard(
  cardId: string,
  reason: string
): Promise<{ error: string | null }> {
  const supabase = createClient()
  const { error } = await supabase
    .from("primary_report_cards")
    .update({
      status: "draft",
      is_approved: false,
      head_teacher_remark: reason,
      updated_at: new Date().toISOString(),
    })
    .eq("id", cardId)
  if (error) return { error: error.message }
  return { error: null }
}

// ---------------------------------------------------------------------------
// Head Teacher Remark Generator
// ---------------------------------------------------------------------------

export interface RemarkInputs {
  studentName: string
  average: number | null
  totalScore: number | null
  position: number | null
  classSize: number
  traitRatings: Record<string, number> | null
  teacherRemark: string | null
}

/**
 * The head teacher voice lives in lib/remarks.ts alongside the class
 * teacher voice, so the two can be kept deliberately different from one
 * another. This wrapper keeps the existing RemarkInputs call signature.
 */
export function generateHeadTeacherRemark(inputs: RemarkInputs): string {
  return buildHeadTeacherRemark({
    studentName: inputs.studentName,
    average: inputs.average ?? 0,
    traitRatings: inputs.traitRatings,
    position: inputs.position,
    classSize: inputs.classSize,
    teacherRemark: inputs.teacherRemark,
  })
}
