import { createClient } from "@/lib/supabase/client"

export const BEHAVIOR_TRAITS = [
  "Punctuality",
  "Attendance",
  "Neatness",
  "Honesty",
  "Politeness",
  "Leadership",
  "Respect",
  "Relationship with Staff",
  "Relationship with Students",
  "Attitude at School",
  "Spirit of Responsibility",
  "Spirit of Co-Operation",
  "Self Control",
  "Sport/Motor Skills",
  "Initiative",
  "Perseverance",
] as const

export type BehaviorTrait = (typeof BEHAVIOR_TRAITS)[number]

export type TraitRatings = Partial<Record<BehaviorTrait, number>>

export type ReportStatus = "draft" | "pending_review" | "approved"

export interface PrimaryReportCardRow {
  id?: string
  student_id: string
  class_id: string
  academic_session_id: string
  term: string
  attendance_present: number | null
  attendance_total: number | null
  next_term_begins: string | null
  fees: string | null              // next term fees in Naira
  // class-level fields (same for all students in class)
  class_traits: string[]           // which traits teacher chose for the class
  trait_ratings: TraitRatings      // per-student trait ratings
  class_teacher_remark: string | null
  head_teacher_remark: string | null
  signature_url: string | null
  status: ReportStatus
  snapshot: Record<string, unknown> | null
  created_at?: string
  updated_at?: string
}

// ─── Class-level config (traits selection & signature) ─────────────────────

export interface ClassReportConfig {
  class_id: string
  academic_session_id: string
  term: string
  selected_traits: string[]
  signature_url: string | null
  next_term_begins: string | null
  fees: string | null
}

export async function getClassReportConfig(
  classId: string,
  sessionId: string,
  term: string
): Promise<ClassReportConfig | null> {
  const supabase = createClient()
  // We store class config as a sentinel row with student_id = class_id (special row)
  const { data } = await supabase
    .from("primary_report_cards")
    .select("class_traits, signature_url, next_term_begins, fees")
    .eq("class_id", classId)
    .eq("academic_session_id", sessionId)
    .eq("term", term)
    .limit(1)
    .maybeSingle()

  if (!data) return null
  return {
    class_id: classId,
    academic_session_id: sessionId,
    term,
    selected_traits: data.class_traits ?? [],
    signature_url: data.signature_url ?? null,
    next_term_begins: data.next_term_begins ?? null,
    fees: data.fees ?? null,
  }
}

// ─── Fetch a single student's report card row ──────────────────────────────

export async function getStudentReportCard(
  studentId: string,
  classId: string,
  sessionId: string,
  term: string
): Promise<PrimaryReportCardRow | null> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from("primary_report_cards")
    .select("*")
    .eq("student_id", studentId)
    .eq("class_id", classId)
    .eq("academic_session_id", sessionId)
    .eq("term", term)
    .maybeSingle()

  if (error || !data) return null
  return data as PrimaryReportCardRow
}

// ─── Upsert a student's report card ────────────────────────────────────────

export async function upsertStudentReportCard(
  row: Omit<PrimaryReportCardRow, "id" | "created_at" | "updated_at">
): Promise<{ error: string | null }> {
  const supabase = createClient()
  const { error } = await supabase
    .from("primary_report_cards")
    .upsert(
      { ...row, updated_at: new Date().toISOString() },
      {
        onConflict: "student_id,class_id,academic_session_id,term",
        ignoreDuplicates: false,
      }
    )
  return { error: error?.message ?? null }
}

// ─── Bulk update class-level fields (traits, signature, next term) ─────────

export async function updateClassReportConfig(
  classId: string,
  sessionId: string,
  term: string,
  patch: Partial<Pick<PrimaryReportCardRow, "class_traits" | "signature_url" | "next_term_begins" | "fees">>
): Promise<{ error: string | null }> {
  const supabase = createClient()
  const { error } = await supabase
    .from("primary_report_cards")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("class_id", classId)
    .eq("academic_session_id", sessionId)
    .eq("term", term)
  return { error: error?.message ?? null }
}

// ─── Mark report as pending review (lock it) ──────────────────────────────

export async function markReportPendingReview(
  studentId: string,
  classId: string,
  sessionId: string,
  term: string,
  snapshot: Record<string, unknown>
): Promise<{ error: string | null }> {
  const supabase = createClient()
  const { error } = await supabase
    .from("primary_report_cards")
    .update({
      status: "pending_review",
      snapshot,
      updated_at: new Date().toISOString(),
    })
    .eq("student_id", studentId)
    .eq("class_id", classId)
    .eq("academic_session_id", sessionId)
    .eq("term", term)
  return { error: error?.message ?? null }
}

// ─── Grade helpers ─────────────────────────────────────────────────────────

export function getGrade(total: number): string {
  if (total >= 80) return "Distinction"
  if (total >= 70) return "Credit"
  if (total >= 50) return "Merit"
  if (total >= 40) return "Pass"
  return "Fair"
}

export function getRemark(total: number): string {
  if (total >= 80) return "A"
  if (total >= 70) return "B"
  if (total >= 50) return "C"
  if (total >= 40) return "D"
  return "F"
}

// ─── Class position / ranking ──────────────────────────────────────────────

// Lives in lib/format.ts so the remark generators can use it without
// pulling the Supabase client into their module graph. Re-exported here
// because existing call sites import it from this module.
export { formatOrdinal } from "@/lib/format"

interface RankableStudent {
  studentId: string
  scores: { total: number | null }[]
}

export interface ClassRanking {
  /** studentId → position (1 = highest average). Only students with scores appear. */
  positions: Record<string, number>
  /** studentId → average across subjects that have a score. */
  averages: Record<string, number>
  /** How many students were ranked (i.e. had at least one score). */
  totalRanked: number
}

/**
 * Ranks a class by average score. Highest average = 1st position.
 * Students who tie share the same position (1, 2, 2, 4 — competition ranking).
 * Students with no scores at all are left out of `positions`.
 */
export function computeClassPositions(students: RankableStudent[]): ClassRanking {
  const rows = students.map((s) => {
    const filled = s.scores.filter((x) => x.total !== null)
    const average = filled.length > 0
      ? Math.round((filled.reduce((sum, x) => sum + (x.total ?? 0), 0) / filled.length) * 100) / 100
      : null
    return { studentId: s.studentId, average }
  })

  const averages: Record<string, number> = {}
  for (const r of rows) {
    if (r.average !== null) averages[r.studentId] = r.average
  }

  const ranked = rows
    .filter((r): r is { studentId: string; average: number } => r.average !== null)
    .sort((a, b) => b.average - a.average)

  const positions: Record<string, number> = {}
  ranked.forEach((r, i) => {
    positions[r.studentId] =
      i > 0 && r.average === ranked[i - 1].average
        ? positions[ranked[i - 1].studentId]
        : i + 1
  })

  return { positions, averages, totalRanked: ranked.length }
}

// Remark generation lives in lib/remarks.ts — both the class teacher and
// head teacher voices are defined together there so they can be kept
// deliberately distinct from one another.
export { generateTeacherRemark, REMARK_WORD_LIMIT } from "@/lib/remarks"
