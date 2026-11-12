"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import {
  BEHAVIOR_TRAITS,
  type BehaviorTrait,
  type TraitRatings,
  type PrimaryReportCardRow,
  type ReportStatus,
  getGrade,
  getRemark,
  computeClassPositions,
  formatOrdinal,
  generateTeacherRemark,
  REMARK_WORD_LIMIT,
  upsertStudentReportCard,
  markReportPendingReview,
  updateClassReportConfig,
} from "@/lib/supabase/reportCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Loader2,
  Save,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Upload,
  ChevronLeft,
  ChevronRight,
  Printer,
  RefreshCw,
  Clock,
  RotateCcw,
  FileDown,
} from "lucide-react";
import PrintableReportCard from "@/components/report-cards/PrintableReportCard";
import type { PrintReportData } from "@/components/report-cards/PrintableReportCard";
import {
  getMarkScheme,
  usesLetterGrade,
  getLetterGrade,
} from "@/lib/gradingScheme";
import { SCHOOL_NAME, SCHOOL_ADDRESS } from "@/lib/school";

// ─── Types ─────────────────────────────────────────────────────────────────

interface SubjectScore {
  subjectId: string;
  subjectName: string;
  ca1: number | null;
  ca2: number | null;
  exam: number | null;
  total: number | null;
}

interface StudentData {
  studentId: string;
  studentName: string;
  admissionNumber: string;
  gender: string;
  // Optional to match StudentScore (components/teacher/types.ts), which feeds this via TemplateB
  dob?: string | null;
  scores: SubjectScore[];
  existingCard?: PrimaryReportCardRow | null;
}

interface Props {
  classId: string;
  className: string;
  sessionId: string;
  sessionName: string;
  term: string;
  totalInClass: number;
  totalStudents?: number;
  students: StudentData[];
  // Class-level config (shared across all students)
  initialTraits: string[];
  initialSignatureUrl: string | null;
  initialNextTerm: string | null;
  initialFees: string | null;
}

// ─── Grading key ───────────────────────────────────────────────────────────

const SCORE_KEY = [
  { range: "80 – 100", grade: "Distinction", remark: "A" },
  { range: "70 – 79", grade: "Credit", remark: "B" },
  { range: "50 – 69", grade: "Merit", remark: "C" },
  { range: "40 – 49", grade: "Pass", remark: "D" },
  { range: "0 – 39", grade: "Fair", remark: "F" },
];

const RATING_KEY = [
  { value: 5, label: "Excellent" },
  { value: 4, label: "Very Good" },
  { value: 3, label: "Good" },
  { value: 2, label: "Fair" },
  { value: 1, label: "Poor" },
];

// ─── Helpers ───────────────────────────────────────────────────────────────

function statusBadge(status: ReportStatus, sentBack = false) {
  if (status === "approved")
    return (
      <Badge className="bg-green-100 text-green-800 border border-green-200">
        <CheckCircle2 className="h-3 w-3 mr-1" />
        Approved
      </Badge>
    );
  if (status === "pending_review")
    return (
      <Badge className="bg-amber-100 text-amber-800 border border-amber-200">
        <Clock className="h-3 w-3 mr-1" />
        Pending Review
      </Badge>
    );
  if (sentBack)
    return (
      <Badge className="bg-red-100 text-red-800 border border-red-200">
        <RotateCcw className="h-3 w-3 mr-1" />
        Sent Back — Needs Revision
      </Badge>
    );
  return (
    <Badge variant="outline" className="text-muted-foreground">
      Draft
    </Badge>
  );
}

// ─── Main Component ────────────────────────────────────────────────────────

export default function PrimaryReportCard({
  classId,
  className,
  sessionId,
  sessionName,
  term,
  totalInClass,
  totalStudents,
  students,
  initialTraits,
  initialSignatureUrl,
  initialNextTerm,
  initialFees,
}: Props) {
  // Basic 7-9 / Unbasic 2 are marked 15 / 15 / 70; all other classes 20 / 20 / 60.
  const markScheme = getMarkScheme(className);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [uploadingSignature, setUploadingSignature] = useState(false);
  const signatureInputRef = useRef<HTMLInputElement>(null);

  // ── Class-level state ────────────────────────────────────────────────────
  const [selectedTraits, setSelectedTraits] = useState<string[]>(initialTraits);
  const [signatureUrl, setSignatureUrl] = useState<string | null>(
    initialSignatureUrl,
  );
  const [nextTermBegins, setNextTermBegins] = useState(initialNextTerm ?? "");
  const [nextTermFees, setNextTermFees] = useState(initialFees ?? "");
  const [showTraitPicker, setShowTraitPicker] = useState(false);

  // ── Per-student state (indexed by studentId) ─────────────────────────────
  const [attendancePresent, setAttendancePresent] = useState<
    Record<string, string>
  >({});
  const [attendanceTotal, setAttendanceTotal] = useState<
    Record<string, string>
  >({});
  const [traitRatings, setTraitRatings] = useState<
    Record<string, TraitRatings>
  >({});
  const [teacherRemark, setTeacherRemark] = useState<Record<string, string>>(
    {},
  );
  const [statuses, setStatuses] = useState<Record<string, ReportStatus>>({});

  // Initialise per-student state from existing DB rows
  useEffect(() => {
    const ap: Record<string, string> = {};
    const at: Record<string, string> = {};
    const tr: Record<string, TraitRatings> = {};
    const rem: Record<string, string> = {};
    const st: Record<string, ReportStatus> = {};

    for (const s of students) {
      const card = s.existingCard;
      ap[s.studentId] = card?.attendance_present?.toString() ?? "";
      at[s.studentId] = card?.attendance_total?.toString() ?? "";
      tr[s.studentId] = card?.trait_ratings ?? {};
      rem[s.studentId] = card?.class_teacher_remark ?? "";
      st[s.studentId] = card?.status ?? "draft";
    }
    setAttendancePresent(ap);
    setAttendanceTotal(at);
    setTraitRatings(tr);
    setTeacherRemark(rem);
    setStatuses(st);
  }, [students]);

  // ── Class ranking (highest average = 1st position) ───────────────────────
  const { positions, totalRanked } = useMemo(
    () => computeClassPositions(students),
    [students],
  );

  const student = students[currentIndex];
  if (!student) return null;

  const sid = student.studentId;
  // A card is "sent back" when status = 'draft' but a head_teacher_remark exists
  // (set by admin when rejecting). It must be unlocked for editing + resubmission.
  const isSentBack =
    statuses[sid] === "draft" && !!student.existingCard?.head_teacher_remark;
  const isLocked =
    statuses[sid] === "pending_review" || statuses[sid] === "approved";

  // ── Score calculations ───────────────────────────────────────────────────
  const allScoresFilled = student.scores.every(
    (s) => s.ca1 !== null && s.ca2 !== null && s.exam !== null,
  );

  const maxPerSubject = 100;
  const totalPossible = student.scores.length * maxPerSubject;
  const totalAchieved = student.scores.reduce(
    (sum, s) => sum + (s.total ?? 0),
    0,
  );
  const averageScore =
    student.scores.length > 0
      ? Math.round(totalAchieved / student.scores.length)
      : 0;

  // Position in class by average score (1st = highest). null when unranked.
  const classPosition = positions[sid] ?? null;

  // Nursery 1 – 3 are not ranked against each other: their summary shows an
  // A – E grade where every other class shows position.
  const showLetterGrade = usesLetterGrade(className);

  // ── Auto-generate remark ─────────────────────────────────────────────────
  // Strongest / weakest subject give the remark something specific to say.
  const scoredSubjects = student.scores.filter((s) => s.total !== null);
  const rankedSubjects = [...scoredSubjects].sort(
    (a, b) => (b.total ?? 0) - (a.total ?? 0),
  );
  const bestSubject = rankedSubjects[0]?.subjectName ?? null;
  const lowestSubject =
    rankedSubjects[rankedSubjects.length - 1]?.subjectName ?? null;
  // With one subject — or a flat set of scores — best and weakest collide.
  const weakestSubject =
    lowestSubject && lowestSubject !== bestSubject ? lowestSubject : null;

  const autoRemark = generateTeacherRemark({
    studentName: student.studentName,
    average: averageScore,
    traitRatings: traitRatings[sid] ?? {},
    bestSubject,
    weakestSubject,
    position: classPosition,
    classSize: totalRanked,
  });

  function handleAutoRemark() {
    setTeacherRemark((prev) => ({ ...prev, [sid]: autoRemark }));
  }

  // ── Save ─────────────────────────────────────────────────────────────────
  const handleSave = useCallback(async () => {
    setSaving(true);
    setSaveMsg(null);
    const row: Omit<PrimaryReportCardRow, "id" | "created_at" | "updated_at"> =
      {
        student_id: sid,
        class_id: classId,
        academic_session_id: sessionId,
        term,
        attendance_present: attendancePresent[sid]
          ? parseInt(attendancePresent[sid])
          : null,
        attendance_total: attendanceTotal[sid]
          ? parseInt(attendanceTotal[sid])
          : null,
        next_term_begins: nextTermBegins || null,
        fees: nextTermFees || null,
        class_traits: selectedTraits,
        trait_ratings: traitRatings[sid] ?? {},
        class_teacher_remark: teacherRemark[sid] ?? null,
        head_teacher_remark: student.existingCard?.head_teacher_remark ?? null,
        signature_url: signatureUrl,
        status: statuses[sid] ?? "draft",
        snapshot: null,
      };
    const { error } = await upsertStudentReportCard(row);
    // Also persist class-level config for all other students
    await updateClassReportConfig(classId, sessionId, term, {
      class_traits: selectedTraits,
      signature_url: signatureUrl,
      next_term_begins: nextTermBegins || null,
      fees: nextTermFees || null,
    });
    setSaving(false);
    setSaveMsg(error ? `Error: ${error}` : "Saved successfully");
    setTimeout(() => setSaveMsg(null), 3000);
  }, [
    sid,
    classId,
    sessionId,
    term,
    attendancePresent,
    attendanceTotal,
    nextTermBegins,
    nextTermFees,
    selectedTraits,
    traitRatings,
    teacherRemark,
    signatureUrl,
    statuses,
    student.existingCard,
  ]);

  // ── Mark pending review ───────────────────────────────────────────────────
  const handleMarkComplete = useCallback(async () => {
    if (!allScoresFilled) return;
    setSaving(true);
    setSaveMsg(null);
    const snapshot = {
      studentName: student.studentName,
      className,
      sessionName,
      term,
      scores: student.scores,
      totalAchieved,
      totalPossible,
      averageScore,
      traitRatings: traitRatings[sid],
      teacherRemark: teacherRemark[sid],
      signatureUrl,
    };
    await markReportPendingReview(sid, classId, sessionId, term, snapshot);
    setStatuses((prev) => ({ ...prev, [sid]: "pending_review" }));
    setSaving(false);
    setSaveMsg("Submitted for review");
    setTimeout(() => setSaveMsg(null), 3000);
  }, [
    allScoresFilled,
    sid,
    classId,
    sessionId,
    term,
    student,
    className,
    sessionName,
    totalAchieved,
    totalPossible,
    averageScore,
    traitRatings,
    teacherRemark,
    signatureUrl,
  ]);

  // ── Signature upload ──────────────────────────────────────────────────────
  async function handleSignatureUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSignature(true);
    const supabase = createClient();
    const ext = file.name.split(".").pop();
    const path = `signatures/${classId}-${Date.now()}.${ext}`;
    const { data, error } = await supabase.storage
      .from("uploads")
      .upload(path, file, { upsert: true });
    if (!error && data) {
      const { data: urlData } = supabase.storage
        .from("uploads")
        .getPublicUrl(path);
      setSignatureUrl(urlData.publicUrl);
    }
    setUploadingSignature(false);
  }

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="space-y-4">
      {/* ── Student navigator ── */}
      <div className="flex items-center justify-between gap-3 bg-muted/40 rounded-lg px-4 py-3 border">
        <Button
          variant="ghost"
          size="sm"
          disabled={currentIndex === 0}
          onClick={() => setCurrentIndex((i) => i - 1)}>
          <ChevronLeft className="h-4 w-4 mr-1" />
          Prev
        </Button>
        <div className="text-center">
          <p className="font-semibold text-sm text-foreground">
            {student.studentName}
          </p>
          <p className="text-xs text-muted-foreground">
            Student {currentIndex + 1} of {students.length}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          disabled={currentIndex === students.length - 1}
          onClick={() => setCurrentIndex((i) => i + 1)}>
          Next
          <ChevronRight className="h-4 w-4 ml-1" />
        </Button>
      </div>

      {/* ── Status + actions ── */}
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div className="flex items-center gap-2">
          {statusBadge(statuses[sid] ?? "draft", isSentBack)}
          {saveMsg && (
            <span
              className={`text-xs font-medium ${saveMsg.startsWith("Error") ? "text-destructive" : "text-green-700"}`}>
              {saveMsg}
            </span>
          )}
        </div>
        <div className="flex gap-2">
          {/* Print / PDF — only when approved */}
          {statuses[sid] === "approved" && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => {
                  const prev = document.title;
                  document.title = `Report Card — ${student.studentName}`;
                  window.print();
                  document.title = prev;
                }}>
                <Printer className="h-3.5 w-3.5" />
                Print
              </Button>
              <Button
                size="sm"
                className="gap-1.5 bg-blue-900 hover:bg-blue-800 text-white"
                onClick={() => {
                  const prev = document.title;
                  document.title = `Report Card — ${student.studentName}`;
                  window.print();
                  document.title = prev;
                }}>
                <FileDown className="h-3.5 w-3.5" />
                Save as PDF
              </Button>
            </>
          )}
          <Button
            size="sm"
            onClick={handleSave}
            disabled={saving || isLocked}
            className="gap-1.5">
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save
          </Button>
          {!isLocked && (
            <Button
              size="sm"
              variant={allScoresFilled ? "default" : "outline"}
              className={`gap-1.5 ${allScoresFilled ? "bg-green-600 hover:bg-green-700" : ""}`}
              onClick={handleMarkComplete}
              disabled={!allScoresFilled || saving}>
              <Lock className="h-3.5 w-3.5" />
              Submit for Review
            </Button>
          )}
        </div>
      </div>

      {/* ── Sent-back notice ── */}
      {isSentBack && student.existingCard?.head_teacher_remark && (
        <div className="flex items-start gap-3 rounded-lg border border-red-300 bg-red-50 px-4 py-3">
          <RotateCcw className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-red-800 text-sm">
              This report card was sent back by the Head Teacher
            </p>
            <p className="text-sm text-red-700 mt-1">
              <span className="font-medium">Reason:</span>{" "}
              {student.existingCard.head_teacher_remark}
            </p>
            <p className="text-xs text-red-600 mt-1">
              Please make the necessary corrections and resubmit for review.
            </p>
          </div>
        </div>
      )}

      {/* ── Missing scores warning ── */}
      {!allScoresFilled && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-sm text-amber-800">
            All subject results must be completed before this report card can be
            submitted for review.
          </p>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* APPROVED — show full printable report card with stamp + signature  */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {statuses[sid] === "approved" &&
        (() => {
          const printData: PrintReportData = {
            studentName: student.studentName,
            studentId: student.admissionNumber || undefined,
            className,
            sessionName,
            term,
            attendance: attendancePresent[sid]
              ? Number(attendancePresent[sid])
              : undefined,
            totalStudents,
            position: classPosition,
            totalRanked,
            nextTermBegins: nextTermBegins || undefined,
            nextTermFees: nextTermFees || undefined,
            teacherRemark: teacherRemark[sid] || undefined,
            headTeacherRemark:
              student.existingCard?.head_teacher_remark || undefined,
            signatureUrl: signatureUrl || undefined,
            traitRatings:
              traitRatings[sid] && Object.keys(traitRatings[sid]).length > 0
                ? (traitRatings[sid] as Record<string, number>)
                : null,
            scores: student.scores.map((s) => ({
              subject_name: s.subjectName,
              ca1: s.ca1,
              ca2: s.ca2,
              exam: s.exam,
              total: s.total,
              grade: s.total !== null ? getGrade(s.total) : "—",
              remark: s.total !== null ? getRemark(s.total) : "—",
            })),
          };
          return (
            <div className="border rounded-xl overflow-hidden shadow-sm print-area">
              <PrintableReportCard data={printData} />
            </div>
          );
        })()}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* REPORT CARD BODY (editable — hidden on print when approved)        */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      <div
        className={`print:shadow-none border rounded-xl bg-white text-foreground overflow-hidden print:border-0 print:rounded-none ${statuses[sid] === "approved" ? "print:hidden" : ""}`}>
        {/* ── 1. HEADER ── */}
        <div className="border-b px-6 py-5 print:px-8 print:py-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-primary/20 bg-muted shrink-0">
                <Image
                  src="/images/hudson-logo.png"
                  alt="School Logo"
                  width={64}
                  height={64}
                  className="object-cover w-full h-full"
                />
              </div>
              <div>
                <h1 className="text-lg font-extrabold uppercase tracking-wide text-foreground leading-tight">
                  {SCHOOL_NAME}
                </h1>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {SCHOOL_ADDRESS}
                </p>
                <p className="text-xs font-semibold text-primary mt-0.5 uppercase tracking-wide">
                  Progress Report Card
                </p>
              </div>
            </div>
            {/* Signature */}
            <div className="text-right shrink-0">
              {signatureUrl ? (
                <div className="space-y-1">
                  <img
                    src={signatureUrl}
                    alt="Teacher Signature"
                    className="h-12 object-contain ml-auto"
                  />
                  {!isLocked && (
                    <button
                      onClick={() => signatureInputRef.current?.click()}
                      className="text-xs text-muted-foreground underline">
                      Change
                    </button>
                  )}
                </div>
              ) : (
                !isLocked && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs"
                    onClick={() => signatureInputRef.current?.click()}
                    disabled={uploadingSignature}>
                    {uploadingSignature ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Upload className="h-3 w-3" />
                    )}
                    Upload Signature
                  </Button>
                )
              )}
              <input
                ref={signatureInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleSignatureUpload}
              />
            </div>
          </div>

          {/* Student info row */}
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2 text-sm border-t pt-3">
            <div>
              <span className="text-xs text-muted-foreground uppercase tracking-wide">
                Name
              </span>
              <p className="font-semibold">{student.studentName}</p>
            </div>
            <div>
              <span className="text-xs text-muted-foreground uppercase tracking-wide">
                Class
              </span>
              <p className="font-semibold">{className}</p>
            </div>
            <div>
              <span className="text-xs text-muted-foreground uppercase tracking-wide">
                Student ID
              </span>
              <p className="font-semibold">{student.admissionNumber || "—"}</p>
            </div>
            <div>
              <span className="text-xs text-muted-foreground uppercase tracking-wide">
                Session
              </span>
              <p className="font-semibold">{sessionName}</p>
            </div>
            <div>
              <span className="text-xs text-muted-foreground uppercase tracking-wide">
                Term
              </span>
              <p className="font-semibold">{term}</p>
            </div>
            <div>
              <span className="text-xs text-muted-foreground uppercase tracking-wide">
                No. in Class
              </span>
              <p className="font-semibold">{totalInClass}</p>
            </div>
            {/* Attendance */}
            <div className="col-span-2 sm:col-span-1">
              <span className="text-xs text-muted-foreground uppercase tracking-wide">
                Attendance
              </span>
              {isLocked ? (
                <p className="font-semibold">
                  {attendancePresent[sid] || "—"} /{" "}
                  {attendanceTotal[sid] || "—"}
                </p>
              ) : (
                <div className="flex items-center gap-1 mt-0.5">
                  <Input
                    type="number"
                    placeholder="0"
                    value={attendancePresent[sid] ?? ""}
                    onChange={(e) =>
                      setAttendancePresent((p) => ({
                        ...p,
                        [sid]: e.target.value,
                      }))
                    }
                    className="h-7 w-16 text-sm px-2"
                    min={0}
                  />
                  <span className="text-muted-foreground text-xs">out of</span>
                  <Input
                    type="number"
                    placeholder="0"
                    value={attendanceTotal[sid] ?? ""}
                    onChange={(e) =>
                      setAttendanceTotal((p) => ({
                        ...p,
                        [sid]: e.target.value,
                      }))
                    }
                    className="h-7 w-16 text-sm px-2"
                    min={0}
                  />
                </div>
              )}
            </div>
            {/* Next term */}
            <div className="col-span-2 sm:col-span-1">
              <span className="text-xs text-muted-foreground uppercase tracking-wide">
                Next Term Begins
              </span>
              {isLocked ? (
                <p className="font-semibold">{nextTermBegins || "—"}</p>
              ) : (
                <Input
                  value={nextTermBegins}
                  onChange={(e) => setNextTermBegins(e.target.value)}
                  placeholder="e.g. 14th September 2025"
                  className="h-7 text-sm mt-0.5 max-w-xs"
                />
              )}
            </div>
            {/* Next term fees */}
            <div className="col-span-2 sm:col-span-1">
              <span className="text-xs text-muted-foreground uppercase tracking-wide">
                Next Term Fees
              </span>
              {isLocked ? (
                <p className="font-semibold">{nextTermFees || "—"}</p>
              ) : (
                <Input
                  value={nextTermFees}
                  onChange={(e) => setNextTermFees(e.target.value)}
                  placeholder="e.g. ₦50,000"
                  className="h-7 text-sm mt-0.5 max-w-xs"
                />
              )}
            </div>
          </div>
        </div>

        {/* ── 2. SUBJECT TABLE ── */}
        <div className="px-6 py-4 print:px-8">
          <h2 className="text-sm font-bold uppercase tracking-wide mb-3 text-foreground">
            Academic Performance
          </h2>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/60 border-b">
                  <th className="text-left px-3 py-2 font-semibold">Subject</th>
                  <th className="text-center px-3 py-2 font-semibold">
                    1st CA
                    <br />
                    <span className="text-xs font-normal text-muted-foreground">
                      ({markScheme.ca1Max})
                    </span>
                  </th>
                  <th className="text-center px-3 py-2 font-semibold">
                    2nd CA
                    <br />
                    <span className="text-xs font-normal text-muted-foreground">
                      ({markScheme.ca2Max})
                    </span>
                  </th>
                  <th className="text-center px-3 py-2 font-semibold">
                    Exam
                    <br />
                    <span className="text-xs font-normal text-muted-foreground">
                      ({markScheme.examMax})
                    </span>
                  </th>
                  <th className="text-center px-3 py-2 font-semibold">
                    Total
                    <br />
                    <span className="text-xs font-normal text-muted-foreground">
                      ({markScheme.totalMax})
                    </span>
                  </th>
                  <th className="text-center px-3 py-2 font-semibold">Avg</th>
                  <th className="text-center px-3 py-2 font-semibold">Grade</th>
                  <th className="text-left px-3 py-2 font-semibold">Remark</th>
                </tr>
              </thead>
              <tbody>
                {student.scores.map((s, i) => {
                  const total = s.total ?? 0;
                  const grade = getGrade(total);
                  const remark = getRemark(total);
                  const missing =
                    s.ca1 === null || s.ca2 === null || s.exam === null;
                  return (
                    <tr
                      key={s.subjectId}
                      className={`border-b last:border-0 ${i % 2 === 0 ? "" : "bg-muted/20"}`}>
                      <td className="px-3 py-2 font-medium">{s.subjectName}</td>
                      <td className="text-center px-3 py-2">
                        {s.ca1 ?? (
                          <span className="text-destructive text-xs">—</span>
                        )}
                      </td>
                      <td className="text-center px-3 py-2">
                        {s.ca2 ?? (
                          <span className="text-destructive text-xs">—</span>
                        )}
                      </td>
                      <td className="text-center px-3 py-2">
                        {s.exam ?? (
                          <span className="text-destructive text-xs">—</span>
                        )}
                      </td>
                      <td className="text-center px-3 py-2 font-semibold">
                        {missing ? "—" : total}
                      </td>
                      <td className="text-center px-3 py-2">
                        {missing ? "—" : `${total}%`}
                      </td>
                      <td className="text-center px-3 py-2">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded text-xs font-bold
                          ${
                            grade === "Distinction"
                              ? "bg-green-100 text-green-800"
                              : grade === "Credit"
                                ? "bg-blue-100 text-blue-800"
                                : grade === "Merit"
                                  ? "bg-yellow-100 text-yellow-800"
                                  : grade === "Pass"
                                    ? "bg-orange-100 text-orange-800"
                                    : "bg-red-100 text-red-800"
                          }`}>
                          {missing ? "—" : grade}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground text-xs">
                        {missing ? "—" : remark}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* ── 3. SUMMARY ── */}
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg border bg-muted/30 px-4 py-3 text-center">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">
                Total Score
              </p>
              <p className="text-lg font-bold text-foreground mt-0.5">
                {allScoresFilled ? `${totalAchieved} / ${totalPossible}` : "—"}
              </p>
            </div>
            <div className="rounded-lg border bg-muted/30 px-4 py-3 text-center">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">
                Average
              </p>
              <p className="text-lg font-bold text-foreground mt-0.5">
                {allScoresFilled ? `${averageScore}%` : "—"}
              </p>
            </div>
            {showLetterGrade ? (
              <div className="rounded-lg border bg-muted/30 px-4 py-3 text-center">
                <p className="text-xs text-muted-foreground uppercase tracking-wide">
                  Grade
                </p>
                <p className="text-lg font-bold text-foreground mt-0.5">
                  {allScoresFilled ? getLetterGrade(averageScore) : "—"}
                </p>
              </div>
            ) : (
              <div className="rounded-lg border bg-muted/30 px-4 py-3 text-center">
                <p className="text-xs text-muted-foreground uppercase tracking-wide">
                  Position
                </p>
                <p className="text-lg font-bold text-foreground mt-0.5">
                  {classPosition !== null ? formatOrdinal(classPosition) : "—"}
                </p>
                {classPosition !== null && (
                  <p className="text-[10px] text-muted-foreground -mt-0.5">
                    out of {totalRanked}
                  </p>
                )}
              </div>
            )}
            <div className="rounded-lg border bg-muted/30 px-4 py-3 text-center">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">
                {showLetterGrade ? "Overall Grade" : "Grade"}
              </p>
              <p className="text-lg font-bold text-foreground mt-0.5">
                {allScoresFilled ? getGrade(averageScore) : "—"}
              </p>
            </div>
          </div>

          {/* Scoring key */}
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">Grading Key:</span>
            {SCORE_KEY.map((k) => (
              <span key={k.grade}>
                <strong>{k.grade}</strong> = {k.range} ({k.remark})
              </span>
            ))}
          </div>
        </div>

        {/* ── 4. BEHAVIOR TRAITS ── */}
        <div className="px-6 py-4 border-t print:px-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold uppercase tracking-wide text-foreground">
              Affective / Behavioural Traits
            </h2>
            {!isLocked && (
              <Button
                variant="outline"
                size="sm"
                className="text-xs h-7"
                onClick={() => setShowTraitPicker(!showTraitPicker)}>
                {showTraitPicker ? "Done" : "Select Traits"}
              </Button>
            )}
          </div>

          {/* Trait picker */}
          {showTraitPicker && !isLocked && (
            <div className="mb-4 p-3 rounded-lg border bg-muted/30">
              <p className="text-xs text-muted-foreground mb-2">
                Select traits to display on all report cards for this class:
              </p>
              <div className="flex flex-wrap gap-2">
                {BEHAVIOR_TRAITS.map((trait) => (
                  <button
                    key={trait}
                    onClick={() =>
                      setSelectedTraits((prev) =>
                        prev.includes(trait)
                          ? prev.filter((t) => t !== trait)
                          : [...prev, trait],
                      )
                    }
                    className={`px-2 py-1 rounded text-xs border transition-colors ${
                      selectedTraits.includes(trait)
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-foreground border-border hover:border-primary/50"
                    }`}>
                    {trait}
                  </button>
                ))}
              </div>
            </div>
          )}

          {selectedTraits.length === 0 ? (
            <p className="text-sm text-muted-foreground italic">
              No traits selected. Click &quot;Select Traits&quot; to add
              behavioral assessments.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {selectedTraits.map((trait) => {
                  const rating =
                    (traitRatings[sid] ?? {})[trait as BehaviorTrait] ?? 0;
                  return (
                    <div
                      key={trait}
                      className="flex items-center justify-between gap-3 rounded border bg-muted/20 px-3 py-2">
                      <span className="text-sm font-medium text-foreground">
                        {trait}
                      </span>
                      <div className="flex gap-1 shrink-0">
                        {[1, 2, 3, 4, 5].map((v) => (
                          <button
                            key={v}
                            disabled={isLocked}
                            onClick={() =>
                              setTraitRatings((prev) => ({
                                ...prev,
                                [sid]: { ...(prev[sid] ?? {}), [trait]: v },
                              }))
                            }
                            className={`w-7 h-7 rounded text-xs font-bold border transition-colors
                              ${
                                rating >= v
                                  ? "bg-primary text-primary-foreground border-primary"
                                  : "bg-background text-muted-foreground border-border hover:border-primary/40"
                              } disabled:cursor-not-allowed`}>
                            {v}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* Rating key */}
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">
                  Rating Key:
                </span>
                {RATING_KEY.map((k) => (
                  <span key={k.value}>
                    <strong>{k.value}</strong> = {k.label}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>

        {/* ── 5. REMARKS ── */}
        <div className="px-6 py-4 border-t print:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Class teacher remark */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold uppercase tracking-wide">
                  Class Teacher&apos;s Remark
                </Label>
                {!isLocked && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-xs gap-1 text-muted-foreground"
                    onClick={handleAutoRemark}>
                    <RefreshCw className="h-3 w-3" />
                    Auto-generate
                  </Button>
                )}
              </div>
              {isLocked ? (
                <p className="text-sm text-foreground p-3 bg-muted/30 rounded-lg min-h-[70px]">
                  {teacherRemark[sid] || (
                    <span className="italic text-muted-foreground">
                      No remark entered.
                    </span>
                  )}
                </p>
              ) : (
                <Textarea
                  rows={3}
                  placeholder="Enter class teacher's remark..."
                  value={teacherRemark[sid] ?? ""}
                  onChange={(e) =>
                    setTeacherRemark((p) => ({ ...p, [sid]: e.target.value }))
                  }
                  className="text-sm resize-none"
                />
              )}
              {!isLocked &&
                (() => {
                  const wordCount = (teacherRemark[sid] ?? "")
                    .trim()
                    .split(/\s+/)
                    .filter(Boolean).length;
                  const over = wordCount > REMARK_WORD_LIMIT;
                  return (
                    <p
                      className={`text-xs text-right ${over ? "text-destructive font-medium" : "text-muted-foreground"}`}>
                      {wordCount} / {REMARK_WORD_LIMIT} words{" "}
                      {over ? "— please shorten" : ""}
                    </p>
                  );
                })()}
            </div>

            {/* Head teacher remark */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold uppercase tracking-wide">
                Head Teacher&apos;s Remark
              </Label>
              {isSentBack && student.existingCard?.head_teacher_remark ? (
                <div className="text-sm p-3 bg-red-50 border border-red-200 rounded-lg min-h-[70px]">
                  <p className="text-red-700 font-medium text-xs mb-1">
                    Sent back — reason:
                  </p>
                  <p className="text-red-800">
                    {student.existingCard.head_teacher_remark}
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground p-3 bg-muted/30 rounded-lg min-h-[70px] italic">
                  {student.existingCard?.head_teacher_remark ||
                    "Awaiting head teacher's comment after review."}
                </p>
              )}
              {statuses[sid] === "approved" && (
                <div className="flex items-center gap-1 text-xs text-green-700">
                  <CheckCircle2 className="h-3 w-3" />
                  Approved by head teacher
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── FOOTER ── */}
        <div className="px-6 py-3 border-t bg-muted/20 print:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              {signatureUrl ? (
                <img
                  src={signatureUrl}
                  alt="Signature"
                  className="h-8 object-contain opacity-80"
                />
              ) : (
                <div className="h-8 w-24 border-b border-dashed border-muted-foreground/40" />
              )}
              <div>
                <p className="font-semibold text-foreground">Class Teacher</p>
                <p>Signature</p>
              </div>
            </div>
            <div>
              <p className="font-semibold text-foreground">Head Teacher</p>
              <div className="h-8 w-32 border-b border-dashed border-muted-foreground/40 mt-1" />
            </div>
            <div>
              <p className="font-semibold text-foreground">Next Term Begins</p>
              <p>{nextTermBegins || "—"}</p>
            </div>
          </div>
        </div>
      </div>
      <style>{`
        @media print {
          .print-area { border: none !important; box-shadow: none !important; border-radius: 0 !important; }
          @page { size: A4 portrait; margin: 12mm 14mm; }
        }
      `}</style>
    </div>
  );
}
