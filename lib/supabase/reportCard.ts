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

export function getClassPosition(avg: number): string {
  return getGrade(avg)
}

export function generateTeacherRemark(
  avg: number,
  traits: TraitRatings,
  studentName: string
): string {
  const firstName = studentName.split(" ")[0]

  const traitEntries = Object.entries(traits).filter(([, v]) => v !== undefined && v !== null) as [string, number][]
  const avgTrait = traitEntries.length > 0
    ? traitEntries.reduce((sum, [, v]) => sum + v, 0) / traitEntries.length
    : 3
  const strongTraits = traitEntries.filter(([, v]) => v >= 4).map(([k]) => k)
  const weakTraits = traitEntries.filter(([, v]) => v <= 2).map(([k]) => k)

  // Academic phrase (short)
  let academic: string
  if (avg >= 80) academic = `${firstName} excelled academically this term with an average of ${avg}%.`
  else if (avg >= 70) academic = `${firstName} performed very well, scoring an average of ${avg}% this term.`
  else if (avg >= 60) academic = `${firstName} showed good academic progress with an average of ${avg}%.`
  else if (avg >= 50) academic = `${firstName} made reasonable effort, achieving ${avg}% this term.`
  else academic = `${firstName} needs to work harder; average score was ${avg}% this term.`

  // Behaviour phrase (short)
  let behaviour: string
  if (avgTrait >= 4) {
    const highlight = strongTraits.length ? ` Notably strong in ${strongTraits.slice(0, 2).join(" and ")}.` : ""
    behaviour = `Demonstrates excellent conduct and character.${highlight}`
  } else if (avgTrait >= 3) {
    behaviour = weakTraits.length
      ? `Good conduct overall; encouraged to improve in ${weakTraits.slice(0, 2).join(" and ")}.`
      : "Shows good conduct and cooperative attitude."
  } else {
    behaviour = weakTraits.length
      ? `Needs significant improvement in ${weakTraits.slice(0, 2).join(" and ")}.`
      : "Behaviour requires consistent improvement."
  }

  // Closing (short)
  const closing = avg >= 70 ? "Keep up the great work!" : "We look forward to better performance next term."

  const full = `${academic} ${behaviour} ${closing}`
  // Enforce 50-word limit
  const words = full.split(/\s+/)
  return words.length <= 50 ? full : words.slice(0, 50).join(" ") + "..."
}
