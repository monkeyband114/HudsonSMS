import { createClient } from "@/lib/supabase/client"
import { generateHeadTeacherRemark as buildHeadTeacherRemark } from "@/lib/remarks"
import { fetchAllRows } from "@/lib/supabase/paginate"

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

interface ClassSubjectRow {
  class_id: string
  subject_id: string
  subjects: { id: string; subject_name: string } | null
}

interface ScoreRow {
  student_id: string
  subject_id: string
  class_id: string
  academic_session_id: string
  ca1: number | null
  ca2: number | null
  exam: number | null
}

/** The DB column is academic_session_id; older code paths used session_id. */
export function cardSessionId(card: Pick<PendingReportCard, "academic_session_id" | "session_id">): string {
  return card.academic_session_id || card.session_id
}

/**
 * Attaches each card's subject scores, taken from the card's OWN class and
 * session (term) — the same slice the teacher's report card editor loads.
 *
 * Call this for the card(s) actually being viewed, not the whole list: a
 * school-wide score query blows past Supabase's 1000-row response cap and
 * silently returns blank results for whichever students fall past the cut.
 */
export async function attachSubjectScores(cards: PendingReportCard[]): Promise<PendingReportCard[]> {
  if (!cards.length) return cards
  const supabase = createClient()

  const classIds = [...new Set(cards.map((c) => c.class_id))]
  const { data: classSubjectData } = await supabase
    .from("class_subjects")
    .select("class_id, subject_id, subjects(id, subject_name)")
    .in("class_id", classIds)
  const classSubjects = (classSubjectData ?? []) as ClassSubjectRow[]

  // One paged query per class + session, limited to the students on these cards.
  const groups = new Map<string, { classId: string; sessionId: string; studentIds: Set<string> }>()
  for (const card of cards) {
    const sessionId = cardSessionId(card)
    const key = `${card.class_id}:${sessionId}`
    const group = groups.get(key) ?? { classId: card.class_id, sessionId, studentIds: new Set<string>() }
    group.studentIds.add(card.student_id)
    groups.set(key, group)
  }

  const scoreLists = await Promise.all(
    [...groups.values()].map(async ({ classId, sessionId, studentIds }) => {
      const { data, error } = await fetchAllRows<ScoreRow>((from, to) =>
        supabase
          .from("student_scores")
          .select("student_id, subject_id, class_id, academic_session_id, ca1, ca2, exam")
          .eq("class_id", classId)
          .eq("academic_session_id", sessionId)
          .in("student_id", [...studentIds])
          .order("id")
          .range(from, to)
      )
      if (error) console.error("[resultApproval] attachSubjectScores error:", error)
      return data
    })
  )
  const scores = scoreLists.flat()

  return cards.map((card) => {
    const sessionId = cardSessionId(card)
    const subjectsForClass = classSubjects.filter((cs) => cs.class_id === card.class_id)
    const subjectScores: SubjectScore[] = subjectsForClass.map((cs) => {
      const subject = cs.subjects
      const score = scores.find(
        (s) =>
          s.student_id === card.student_id &&
          s.subject_id === cs.subject_id &&
          s.class_id === card.class_id &&
          s.academic_session_id === sessionId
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
    const teacher_remark = card.class_teacher_remark ?? card.teacher_remark ?? null
    return { ...card, subjectScores, teacher_remark }
  })
}

/**
 * Lists every card with the given status across all terms, paged so older
 * terms aren't cut off once the school passes 1000 cards. Cards come back
 * WITHOUT subjectScores — call attachSubjectScores() on the one being opened.
 */
async function fetchReportCardsByStatus(status: ApprovalStatus): Promise<PendingReportCard[]> {
  const supabase = createClient()
  const { data, error } = await fetchAllRows<PendingReportCard>((from, to) =>
    supabase
      .from("primary_report_cards")
      .select(CARD_SELECT)
      .eq("status", status)
      .order("updated_at", { ascending: false })
      .order("id")
      .range(from, to)
  )
  if (error) console.error(`[resultApproval] fetch ${status} report cards error:`, error)
  return data.map((card) => ({
    ...card,
    // Normalise so the panel always reads the teacher remark from one field
    teacher_remark: card.class_teacher_remark ?? card.teacher_remark ?? null,
  }))
}

export function fetchPendingReportCards(): Promise<PendingReportCard[]> {
  return fetchReportCardsByStatus("pending_review")
}

export function fetchApprovedReportCards(): Promise<PendingReportCard[]> {
  return fetchReportCardsByStatus("approved")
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
