"use client"

import { useState, useCallback, useRef } from "react"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  CheckCircle2,
  XCircle,
  Sparkles,
  Loader2,
  AlertTriangle,
  Printer,
  FileDown,
} from "lucide-react"
import {
  approveReportCard,
  rejectReportCard,
  saveHeadTeacherRemark,
  generateHeadTeacherRemark,
  type PendingReportCard,
} from "@/lib/supabase/resultApproval"
import PrintableReportCard from "@/components/report-cards/PrintableReportCard"
import type { PrintReportData } from "@/components/report-cards/PrintableReportCard"
import { usesLetterGrade } from "@/lib/gradingScheme"

interface ResultApprovalPanelProps {
  card: PendingReportCard
  classSize: number
  /** Position in class by average score — 1 = highest. Computed by the parent. */
  position?: number | null
  /** How many pupils were ranked, for the "out of N" caption. */
  totalRanked?: number | null
  onApproved: (cardId: string) => void
  onRejected: (cardId: string) => void
}

// Grade helpers (mirror PrimaryReportCard)
function getGrade(total: number): string {
  if (total >= 80) return "Distinction"
  if (total >= 70) return "Credit"
  if (total >= 50) return "Merit"
  if (total >= 40) return "Pass"
  return "Fair"
}

function getRemark(total: number): string {
  if (total >= 80) return "A"
  if (total >= 70) return "B"
  if (total >= 50) return "C"
  if (total >= 40) return "D"
  return "F"
}

export default function ResultApprovalPanel({
  card,
  classSize,
  position = null,
  totalRanked = null,
  onApproved,
  onRejected,
}: ResultApprovalPanelProps) {
  const [remark, setRemark]             = useState(card.head_teacher_remark ?? "")
  const [sendBackNote, setSendBackNote] = useState("")
  const [showSendBack, setShowSendBack] = useState(false)
  const [saving, setSaving]             = useState(false)
  const [approving, setApproving]       = useState(false)
  const [rejecting, setRejecting]       = useState(false)
  const [error, setError]               = useState<string | null>(null)
  const [generated, setGenerated]       = useState(false)
  const printRef = useRef<HTMLDivElement>(null)

  const studentName   = card.student?.full_name ?? "Student"
  const studentId     = card.student?.student_id ?? card.student?.admission_number ?? undefined
  const className     = card.class?.class_name ?? "—"
  const sessionName   = card.session?.session_name ?? "—"
  const term          = card.term ?? card.session?.term ?? "—"
  const teacherRemark = card.teacher_remark ?? (card as any).class_teacher_remark ?? null

  const scores        = card.subjectScores ?? []
  const traits        = card.trait_ratings as Record<string, number> | null

  // Score totals
  const totalAchieved = scores.reduce((sum, s) => sum + (s.total ?? 0), 0)
  const averageScore  = scores.length > 0 ? Math.round(totalAchieved / scores.length) : 0

  // Build print data — headTeacherRemark is live-bound to the remark state
  const printData: PrintReportData = {
    studentName,
    studentId,
    className,
    sessionName,
    term,
    attendance:         card.attendance_present ?? undefined,
    totalStudents:      classSize || undefined,
    position:           position ?? undefined,
    totalRanked:        totalRanked ?? undefined,
    nextTermBegins:     card.next_term_begins   ?? undefined,
    nextTermFees:       card.fees               ?? undefined,
    teacherRemark:      teacherRemark           ?? undefined,
    headTeacherRemark:  remark || undefined,
    signatureUrl:       card.signature_url      ?? undefined,
    traitRatings:       traits,
    scores: scores.map((s) => ({
      subject_name: s.subjectName,
      ca1:   s.ca1   ?? null,
      ca2:   s.ca2   ?? null,
      exam:  s.exam  ?? null,
      total: s.total ?? null,
      grade:  s.total !== null ? getGrade(s.total)  : "—",
      remark: s.total !== null ? getRemark(s.total) : "—",
    })),
  }

  const printTitle = `Report Card — ${studentName} — ${term} Term`
  const handlePrint = () => {
    const prev = document.title
    document.title = printTitle
    window.print()
    document.title = prev
  }

  const handleGenerate = useCallback(() => {
    const generated = generateHeadTeacherRemark({
      studentName,
      average:    card.average_score ?? averageScore,
      totalScore: card.total_score   ?? totalAchieved,
      // Nursery 1 – 3 cards show a letter grade instead of position, so the
      // head teacher's remark must not cite a standing the card never prints.
      position:   usesLetterGrade(className) ? null : position ?? card.class_position,
      classSize:  totalRanked ?? classSize,
      traitRatings:  traits,
      teacherRemark: card.teacher_remark,
    })
    setRemark(generated)
    setGenerated(true)
  }, [studentName, card, classSize, position, totalRanked, traits, averageScore, totalAchieved])

  const handleSave = async () => {
    setSaving(true)
    setError(null)
    const { error } = await saveHeadTeacherRemark(card.id, remark)
    setSaving(false)
    if (error) setError(error)
  }

  const handleApprove = async () => {
    if (!remark.trim()) {
      setError("Please enter or generate a Head Teacher remark before approving.")
      return
    }
    setApproving(true)
    setError(null)
    const { error } = await approveReportCard(card.id, remark)
    setApproving(false)
    if (error) { setError(error); return }
    onApproved(card.id)
  }

  const handleSendBack = async () => {
    if (!sendBackNote.trim()) {
      setError("Please enter a reason before sending back.")
      return
    }
    setRejecting(true)
    setError(null)
    const { error } = await rejectReportCard(card.id, sendBackNote)
    setRejecting(false)
    if (error) { setError(error); return }
    onRejected(card.id)
  }

  return (
    <div className="space-y-5">

      {/* ── Print / PDF toolbar (hidden on print) ── */}
      <div className="flex gap-2 print-hidden">
        <Button variant="outline" size="sm" className="gap-1.5" onClick={handlePrint}>
          <Printer className="h-3.5 w-3.5" />
          Print Report Card
        </Button>
        <Button
          size="sm"
          className="gap-1.5 bg-blue-900 hover:bg-blue-800 text-white"
          onClick={handlePrint}
        >
          <FileDown className="h-3.5 w-3.5" />
          Save as PDF
        </Button>
      </div>

      {/* ── Printable report card ── */}
      <div ref={printRef} className="print-area border rounded-xl overflow-hidden shadow-sm">
        <PrintableReportCard data={printData} />
      </div>

      {/* ── Admin-only: Head Teacher Remark editor (hidden on print) ── */}
      <div className="print-hidden rounded-xl border bg-muted/20 p-4 space-y-4">
        <h3 className="text-sm font-bold uppercase tracking-wide text-foreground">Head Teacher&apos;s Remark</h3>
        <div className="flex-1 space-y-2">
          <Textarea
            value={remark}
            onChange={(e) => { setRemark(e.target.value); setGenerated(false) }}
            placeholder="Write or generate the Head Teacher's remark…"
            rows={3}
            className="text-sm resize-none"
          />
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={handleGenerate}>
              <Sparkles className="h-3 w-3 text-amber-500" />
              {generated ? "Re-generate" : "Auto-generate"}
            </Button>
            <Button variant="ghost" size="sm" className="text-xs text-muted-foreground" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : null}
              Save Remark
            </Button>
          </div>
        </div>
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="print-hidden flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
          <button className="ml-auto text-destructive/60 hover:text-destructive" onClick={() => setError(null)}>✕</button>
        </div>
      )}

      {/* ── Send Back panel ── */}
      {showSendBack && (
        <div className="print-hidden rounded-xl border border-destructive/30 bg-destructive/5 p-4 space-y-3">
          <p className="text-sm font-semibold text-destructive">Send Back to Teacher</p>
          <p className="text-xs text-muted-foreground">
            Enter a note explaining what needs to be corrected. The teacher will see this when they re-open the report card.
          </p>
          <Textarea
            value={sendBackNote}
            onChange={(e) => setSendBackNote(e.target.value)}
            placeholder="e.g. Please recheck scores for Mathematics and Behaviour Traits…"
            rows={3}
            className="resize-none text-sm border-destructive/30 focus-visible:ring-destructive/40"
          />
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="text-xs" onClick={() => { setShowSendBack(false); setSendBackNote("") }}>
              Cancel
            </Button>
            <Button size="sm" className="gap-1.5 text-xs bg-destructive hover:bg-destructive/90 text-white" onClick={handleSendBack} disabled={rejecting}>
              {rejecting ? <Loader2 className="h-3 w-3 animate-spin" /> : <XCircle className="h-3 w-3" />}
              Confirm Send Back
            </Button>
          </div>
        </div>
      )}

      {/* ── Approve / Send Back buttons ── */}
      {!showSendBack && (
        <div className="print-hidden flex flex-wrap gap-2">
          <Button
            className="gap-1.5 bg-green-700 hover:bg-green-600 text-white"
            onClick={handleApprove}
            disabled={approving}
          >
            {approving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            Approve Result
          </Button>
          <Button
            variant="outline"
            className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10"
            onClick={() => setShowSendBack(true)}
          >
            <XCircle className="h-4 w-4" />
            Send Back to Teacher
          </Button>
        </div>
      )}

      {/* ── Print styles ── */}
      <style>{`
        @media print {
          .print-hidden { display: none !important; }
          .print-area { border: none !important; box-shadow: none !important; border-radius: 0 !important; }
          @page { size: A4 portrait; margin: 12mm 14mm; }
        }
      `}</style>
    </div>
  )
}
