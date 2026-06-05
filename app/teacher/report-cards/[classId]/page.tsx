"use client"

import { useState, useEffect, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Loader2, ArrowLeft, ScrollText, AlertCircle, Trophy, ChevronDown, ChevronUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import ReportCardSelector from "@/components/teacher/ReportCardSelector"
import type { ReportCardData, StudentScore, SubjectScore } from "@/components/teacher/types"
import type { PrimaryReportCardRow } from "@/lib/supabase/reportCard"

// Helper to format position with ordinal suffix
function formatPosition(pos: number): string {
  const suffixes = ["th", "st", "nd", "rd"]
  const v = pos % 100
  return pos + (suffixes[(v - 20) % 10] || suffixes[v] || suffixes[0])
}

const TEMPLATE_A_CLASSES = [
  "play group", "unbasic", "nursery 1", "pre nursery", "pre-kg",
  "nursery 1a", "nursery 1b", "unbasic 3", "kg 1b",
]

function getTemplateName(className: string): "A" | "B" {
  return TEMPLATE_A_CLASSES.includes(className.trim().toLowerCase()) ? "A" : "B"
}

function gradeFromScore(score: number): string {
  if (score >= 80) return "Distinction"
  if (score >= 70) return "Credit"
  if (score >= 50) return "Merit"
  if (score >= 40) return "Pass"
  return "Fair"
}

function remarkFromGrade(grade: string): string {
  switch (grade) {
    case "Distinction": return "A"
    case "Credit": return "B"
    case "Merit": return "C"
    case "Pass": return "D"
    default: return "F"
  }
}

export default function ReportCardClassPage() {
  const params = useParams()
  const router = useRouter()
  const rawClassId = params?.classId
  const classId = Array.isArray(rawClassId) ? rawClassId[0] : rawClassId

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reportData, setReportData] = useState<ReportCardData | null>(null)
  const [template, setTemplate] = useState<"A" | "B">("B")
  const [showRanking, setShowRanking] = useState(false)

  const fetchReportData = useCallback(async () => {
    if (!classId) return
    setLoading(true)
    setError(null)
    const supabase = createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setError("Not authenticated."); setLoading(false); return }

    // Active session
    const { data: session } = await supabase
      .from("academic_sessions")
      .select("id, session_name, term")
      .eq("is_active", true)
      .single()
    if (!session) { setError("No active academic session found."); setLoading(false); return }

    // Class info
    const { data: classData } = await supabase
      .from("classes")
      .select("id, class_name")
      .eq("id", classId)
      .single()
    if (!classData) { setError("Class not found."); setLoading(false); return }
    console.log("classname:", classData.class_name)
    const tmpl = getTemplateName(classData.class_name)
    console.log(tmpl)
    setTemplate(tmpl)

    // Enrolled students - try new table first, fall back to old table
    let enrollments: { student_id: string }[] | null = null

    const { data: newEnrollments } = await supabase
      .from("student_enrollments_v2")
      .select("student_id")
      .eq("class_id", classId)
      .eq("session_id", session.id)

    if (newEnrollments && newEnrollments.length > 0) {
      enrollments = newEnrollments
    } else {
      // Fall back to old enrollment table for archived sessions
      const { data: oldEnrollments } = await supabase
        .from("student_enrollments")
        .select("student_id")
        .eq("class_id", classId)
        .eq("academic_session_id", session.id)
        .eq("status", "active")

      enrollments = oldEnrollments
    }

    if (!enrollments || enrollments.length === 0) {
      setError("No active students enrolled in this class for this session.")
      setLoading(false)
      return
    }
    const studentIds = enrollments.map((e) => e.student_id)

    // Student profiles
    const { data: studentProfiles } = await supabase
      .from("users")
      .select("id, full_name, student_id, admission_number, gender, date_of_birth")
      .in("id", studentIds)

    // Subjects for class
    const { data: classSubjects } = await supabase
      .from("class_subjects")
      .select("subject_id, subjects(id, subject_name)")
      .eq("class_id", classId)

    if (!classSubjects || classSubjects.length === 0) {
      setError("No subjects are assigned to this class.")
      setLoading(false)
      return
    }
    const subjectIds = classSubjects.map((cs) => cs.subject_id)

    // Scores
    const { data: scores } = await supabase
      .from("student_scores")
      .select("student_id, subject_id, ca1, ca2, exam")
      .eq("class_id", classId)
      .eq("academic_session_id", session.id)
      .in("student_id", studentIds)
      .in("subject_id", subjectIds)

    // Existing primary_report_cards rows for this class/session/term
    let existingCards: PrimaryReportCardRow[] = []
    if (tmpl === "B") {
      const { data: cards } = await supabase
        .from("primary_report_cards")
        .select("*")
        .eq("class_id", classId)
        .eq("academic_session_id", session.id)
        .eq("term", session.term)
        .in("student_id", studentIds)
      existingCards = (cards ?? []) as PrimaryReportCardRow[]
    }

    // Class-level config: traits, signature, next term, fees — read from any row (same for all)
    const configRow = existingCards[0] ?? null
    const initialTraits: string[] = configRow?.class_traits ?? []
    const initialSignatureUrl: string | null = configRow?.signature_url ?? null
    const initialNextTerm: string | null = configRow?.next_term_begins ?? null
    const initialFees: string | null = configRow?.fees ?? null

    // Build student data
    const students: StudentScore[] = (studentProfiles ?? [])
      .map((profile) => {
        const subjectScores: SubjectScore[] = classSubjects.map((cs) => {
          const subject = cs.subjects as { id: string; subject_name: string } | null
          const score = (scores ?? []).find(
            (s) => s.student_id === profile.id && s.subject_id === cs.subject_id
          )
          const ca1 = score?.ca1 ?? null
          const ca2 = score?.ca2 ?? null
          const exam = score?.exam ?? null
          const total =
            ca1 !== null && ca2 !== null && exam !== null
              ? Number(ca1) + Number(ca2) + Number(exam)
              : null
          const grade = total !== null ? gradeFromScore(total) : "—"
          const remark = total !== null ? remarkFromGrade(grade) : "—"
          return {
            subjectId: cs.subject_id,
            subjectName: subject?.subject_name ?? "Unknown Subject",
            ca1, ca2, exam, total, grade, remark,
          }
        })

        const existingCard =
          existingCards.find((c) => c.student_id === profile.id) ?? null

        return {
          studentId: profile.id,
          studentName: profile.full_name ?? "Unknown Student",
          admissionNumber: profile.student_id ?? profile.admission_number ?? "",
          gender: profile.gender ?? "",
          dob: profile.date_of_birth ?? null,
          scores: subjectScores,
          existingCard,
        }
      })
      .sort((a, b) => a.studentName.localeCompare(b.studentName))

    setReportData({
      classId,
      sessionId: session.id,
      className: classData.class_name,
      sessionName: session.session_name,
      term: session.term,
      schoolName: "Hudson Group of Schools",
      students,
      initialTraits,
      initialSignatureUrl,
      initialNextTerm,
      initialFees,
    })

    setLoading(false)
  }, [classId])

  useEffect(() => {
    fetchReportData()
  }, [fetchReportData])

  return (
    <div className="space-y-6">
      {/* Top bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/teacher/report-cards")}
            className="gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <div>
            <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
              <ScrollText className="h-5 w-5 text-primary" />
              {reportData?.className ?? "Report Cards"}
            </h1>
            {reportData && (
              <p className="text-sm text-muted-foreground">
                {reportData.sessionName} &mdash; {reportData.term}
              </p>
            )}
          </div>
        </div>

        {reportData && (
          <Badge
            className={
              template === "A"
                ? "bg-purple-100 text-purple-800 border-purple-300 border"
                : "bg-blue-100 text-blue-800 border-blue-300 border"
            }
          >
            {template === "A"
              ? "Template A — Behavioral / Skill-based"
              : "Template B — Subject-based"}
          </Badge>
        )}
      </div>

      {/* Student Ranking Section */}
      {reportData && reportData.students.length > 0 && (
        <div className="border rounded-lg bg-card">
          <button
            onClick={() => setShowRanking(!showRanking)}
            className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-muted/50 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" />
              <span className="font-semibold text-foreground">Class Ranking by Average Score</span>
              <Badge variant="outline" className="ml-2">{reportData.students.length} students</Badge>
            </div>
            {showRanking ? (
              <ChevronUp className="h-5 w-5 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-5 w-5 text-muted-foreground" />
            )}
          </button>

          {showRanking && (() => {
            // Calculate rankings
            const rankedStudents = reportData.students
              .map((student) => {
                const filledScores = student.scores.filter(
                  (s) => s.ca1 !== null && s.ca2 !== null && s.exam !== null && s.total !== null
                )
                const totalAchieved = filledScores.reduce((sum, s) => sum + (s.total ?? 0), 0)
                const averageScore = filledScores.length > 0
                  ? Math.round((totalAchieved / filledScores.length) * 100) / 100
                  : 0
                return {
                  studentId: student.studentId,
                  studentName: student.studentName,
                  admissionNumber: student.admissionNumber,
                  averageScore,
                  hasScores: filledScores.length > 0,
                }
              })
              .sort((a, b) => b.averageScore - a.averageScore)
              .map((student, index, arr) => {
                // Handle tied positions
                let position = index + 1
                if (index > 0 && student.averageScore === arr[index - 1].averageScore) {
                  // Find the first student with this score
                  const firstWithScore = arr.findIndex((s) => s.averageScore === student.averageScore)
                  position = firstWithScore + 1
                }
                return { ...student, position }
              })

            return (
              <div className="border-t">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-muted/50 border-b">
                        <th className="px-4 py-2.5 text-left font-semibold text-muted-foreground w-20">Position</th>
                        <th className="px-4 py-2.5 text-left font-semibold text-muted-foreground">Student Name</th>
                        <th className="px-4 py-2.5 text-left font-semibold text-muted-foreground">Student ID</th>
                        <th className="px-4 py-2.5 text-right font-semibold text-muted-foreground">Average Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rankedStudents.map((student, idx) => (
                        <tr
                          key={student.studentId}
                          className={`border-b last:border-b-0 ${idx % 2 === 0 ? "bg-background" : "bg-muted/20"} ${student.position <= 3 ? "bg-amber-50/50" : ""}`}
                        >
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              {student.position === 1 && <Trophy className="h-4 w-4 text-amber-500" />}
                              {student.position === 2 && <Trophy className="h-4 w-4 text-slate-400" />}
                              {student.position === 3 && <Trophy className="h-4 w-4 text-amber-700" />}
                              <span className={`font-semibold ${student.position <= 3 ? "text-amber-700" : "text-foreground"}`}>
                                {formatPosition(student.position)}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-2.5 font-medium text-foreground">{student.studentName}</td>
                          <td className="px-4 py-2.5 text-muted-foreground">{student.admissionNumber || "—"}</td>
                          <td className="px-4 py-2.5 text-right">
                            {student.hasScores ? (
                              <span className={`font-semibold ${student.averageScore >= 70 ? "text-green-600" : student.averageScore >= 50 ? "text-amber-600" : "text-red-600"}`}>
                                {student.averageScore.toFixed(1)}%
                              </span>
                            ) : (
                              <span className="text-muted-foreground italic">No scores</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          })()}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : error ? (
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-5 py-4">
          <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-red-800">Unable to load report cards</p>
            <p className="text-sm text-red-700 mt-0.5">{error}</p>
          </div>
        </div>
      ) : reportData ? (
        <ReportCardSelector data={reportData} />
      ) : null}
    </div>
  )
}
