"use client"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { createClient } from "@/lib/supabase/client"
import { checkResultAccess, fetchStudentResults, fetchResultsFromAPI } from "@/lib/supabase/studentResults"
import type { StudentResultData } from "@/lib/supabase/studentResults"
import PrintableReportCard from "@/components/report-cards/PrintableReportCard"
import type { PrintReportData } from "@/components/report-cards/PrintableReportCard"
import { Printer, FileDown, Lock, AlertCircle, Trophy, ChevronLeft } from "lucide-react"
import Link from "next/link"

function mapResultToprint(card: StudentResultData, name: string): PrintReportData {
  return {
    studentName:        name,
    className:          card.className,
    sessionName:        card.sessionName,
    term:               card.term,
    attendance:         card.attendance,
    totalStudents:      card.totalStudents,
    position:           card.position,
    totalRanked:        card.totalRanked,
    nextTermBegins:     card.nextTermBegins,
    nextTermFees:       card.fees,
    headTeacherRemark:  card.headTeacherRemark,
    teacherRemark:      card.teacherRemark,
    traitRatings:       card.traitRatings ?? null,
    scores: card.scores.map((s) => ({
      subject_name: s.subject_name,
      ca1:   s.ca1   ?? null,
      ca2:   s.ca2   ?? null,
      exam:  s.exam  ?? null,
      total: s.total ?? null,
      grade: s.grade,
      remark: s.remark,
    })),
  }
}

export default function StudentResultsPage() {
  const [loading, setLoading]       = useState(true)
  const [access, setAccess]         = useState<"ok" | "unpaid" | "not_approved" | "no_class" | null>(null)
  const [results, setResults]       = useState<StudentResultData[]>([])
  const [activeIdx, setActiveIdx]   = useState(0)
  const [studentName, setStudentName] = useState("")
  const printRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    async function init() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }

      // Fetch student name
      const { data: profile } = await supabase
        .from("users")
        .select("full_name")
        .eq("id", user.id)
        .single()
      setStudentName(profile?.full_name ?? "")

      // Single API call handles fee check + report card fetch via service role
      const { access, results } = await fetchResultsFromAPI()
      setAccess(access === "error" ? "not_approved" : access)
      if (access === "ok") {
        setResults(results)
      }
      setLoading(false)
    }
    init()
  }, [])

  const handlePrint = (title?: string) => {
    const prev = document.title
    if (title) document.title = title
    window.print()
    if (title) document.title = prev
  }

  // ── Loading ──────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-[700px] w-full rounded-xl" />
      </div>
    )
  }

  // ── Access denied ────────────────────────────────────────────────────────
  if (access !== "ok") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-4">
        <div className="max-w-md w-full text-center space-y-4">
          <div className="flex justify-center">
            <div className="p-5 rounded-full bg-muted">
              <Lock className="h-10 w-10 text-muted-foreground" />
            </div>
          </div>
          <h2 className="text-xl font-bold">Results Not Available</h2>
          <p className="text-muted-foreground leading-relaxed text-sm">
            Your result is not available — either because your fees have not been paid or the results have not been released yet. Please contact the school office for assistance.
          </p>
          <div className="flex items-center gap-2 text-sm justify-center">
            <AlertCircle className={`h-4 w-4 ${access === "unpaid" ? "text-red-500" : "text-amber-500"}`} />
            <span className="text-muted-foreground">
              {access === "unpaid"       && "School fees have not been marked as paid."}
              {access === "not_approved" && "Results have not been approved by the head teacher yet."}
              {access === "no_class"     && "You are not currently enrolled in a class."}
            </span>
          </div>
        </div>
      </div>
    )
  }

  if (results.length === 0) {
    return (
      <div className="space-y-6 p-6">
        <h1 className="text-2xl font-bold">My Results</h1>
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Trophy className="h-12 w-12 opacity-30 mb-3" />
          <p className="text-muted-foreground">No approved results found.</p>
        </div>
      </div>
    )
  }

  const card = results[activeIdx]
  const printData = mapResultToprint(card, studentName)
  const printTitle = `Report Card — ${studentName} — ${card.term} Term ${card.sessionName}`

  return (
    <div className="space-y-4">

      {/* ── Toolbar (hidden on print) ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 print-hidden px-1">
        <div className="flex items-center gap-3">
          <Link href="/student/dashboard">
            <Button variant="ghost" size="sm" className="gap-1.5">
              <ChevronLeft className="h-4 w-4" />
              Back
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-bold text-foreground">My Results</h1>
            <p className="text-xs text-muted-foreground">Approved academic report card</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => handlePrint(printTitle)}
          >
            <Printer className="h-4 w-4" />
            Print Report Card
          </Button>
          <Button
            className="gap-2 bg-blue-900 hover:bg-blue-800 text-white"
            onClick={() => handlePrint(printTitle)}
          >
            <FileDown className="h-4 w-4" />
            Save as PDF
          </Button>
        </div>
      </div>

      {/* ── Term selector ── */}
      {results.length > 1 && (
        <div className="flex gap-2 flex-wrap print-hidden px-1">
          {results.map((r, i) => (
            <button
              key={r.reportCardId}
              onClick={() => setActiveIdx(i)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                i === activeIdx
                  ? "bg-blue-900 text-white border-blue-900"
                  : "bg-background text-muted-foreground border-border hover:bg-muted"
              }`}
            >
              {r.term} Term — {r.sessionName}
            </button>
          ))}
        </div>
      )}

      {/* ── Report card (printable) ── */}
      <div ref={printRef} className="print-area">
        <PrintableReportCard data={printData} />
      </div>
    </div>
  )
}
