// Shared types for report card templates

export interface StudentScore {
  studentId: string
  studentName: string
  admissionNumber: string
  gender: string
  dob?: string | null
  scores: SubjectScore[]
  existingCard?: import("@/lib/supabase/reportCard").PrimaryReportCardRow | null
}

export interface SubjectScore {
  subjectId: string
  subjectName: string
  ca1: number | null
  ca2: number | null
  exam: number | null
  total: number | null
  grade: string
  remark: string
}

export interface ReportCardData {
  // identifiers needed by PrimaryReportCard
  classId: string
  sessionId: string
  className: string
  sessionName: string
  term: string
  schoolName: string
  students: StudentScore[]
  // class-level config
  initialTraits?: string[]
  initialSignatureUrl?: string | null
  initialNextTerm?: string | null
  initialFees?: string | null
}


// KG / Nursery behavioral assessment types
export type KGRating = "S" | "P" | "N/D" | ""

export interface KGSkillRating {
  skill: string
  rating: KGRating
}

export interface KGSection {
  title: string
  subsections?: Array<{
    subtitle: string
    skills: KGSkillRating[]
  }>
  skills?: KGSkillRating[]
}

export interface KGAssessment {
  studentId: string
  classId: string
  sessionId: string
  term: string
  leftSections: KGSection[]
  rightSections: KGSection[]
  generalComments: string
  classTeacher: string
  headTeacher: string
  nextTermBegins: string
  fees: string
}
