"use client"

/**
 * PrintableReportCard
 * -------------------
 * Dedicated print / PDF layout used by both:
 *   - app/student/results/page.tsx
 *   - components/admin/ResultApprovalPanel.tsx
 *
 * Design rules:
 *   - School blue: #1e3a8a  (Tailwind blue-900)
 *   - All print-only elements are inside @media print
 *   - Stamp is an SVG rendered inline (no external image needed)
 *   - Head teacher signature line is always shown
 */

import Image from "next/image"
import { formatOrdinal } from "@/lib/supabase/reportCard"
import { getMarkScheme, usesLetterGrade, getLetterGrade } from "@/lib/gradingScheme"
import { SCHOOL_NAME, SCHOOL_ADDRESS } from "@/lib/school"

// ── Grade helpers ─────────────────────────────────────────────────────────────

export function getGradePrint(total: number): string {
  if (total >= 80) return "Distinction"
  if (total >= 70) return "Credit"
  if (total >= 50) return "Merit"
  if (total >= 40) return "Pass"
  return "Fair"
}

export function gradeColorClass(grade: string): string {
  switch (grade) {
    case "Distinction": return "grade-distinction"
    case "Credit":      return "grade-credit"
    case "Merit":       return "grade-merit"
    case "Pass":        return "grade-pass"
    default:            return "grade-fair"
  }
}

// ── Types ─────────────────────────────────────────────────────────────────────

export interface PrintScore {
  subject_name: string
  ca1:   number | null
  ca2:   number | null
  exam:  number | null
  total: number | null
  grade: string
  remark: string
}

export interface PrintReportData {
  studentName:       string
  studentId?:        string
  className:         string
  sessionName:       string
  term:              string
  attendance?:       number | string | null
  totalStudents?:    number | null
  /** Position in class by average score — 1 = highest average. */
  position?:         number | null
  /** How many students were ranked, for the "out of N" caption. */
  totalRanked?:      number | null
  nextTermBegins?:   string | null
  nextTermFees?:     string | null
  teacherRemark?:    string | null
  headTeacherRemark?: string | null
  signatureUrl?:     string | null
  traitRatings?:     Record<string, number> | null
  scores:            PrintScore[]
}

// ── School Stamp SVG ─────────────────────────────────────────────────────────

function SchoolStamp() {
  return (
    <svg
      viewBox="0 0 160 160"
      width="96"
      height="96"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Hudson Group of Schools Stamp"
    >
      {/* Outer ring - Cyan */}
      <circle cx="80" cy="80" r="76" fill="none" stroke="#0F2B4D" strokeWidth="3" />
      {/* Inner ring */}
      <circle cx="80" cy="80" r="64" fill="none" stroke="#0F2B4D" strokeWidth="1.5" />
      {/* Dashed middle ring */}
      <circle cx="80" cy="80" r="70" fill="none" stroke="#0F2B4D" strokeWidth="1" strokeDasharray="4 3" />

      {/* Curved top text: HUDSON GROUP OF SCHOOLS */}
      <defs>
        <path id="topArc" d="M 14,80 A 66,66 0 0,1 146,80" />
        <path id="bottomArc" d="M 18,90 A 62,62 0 0,0 142,90" />
      </defs>
      <text fontSize="10" fontWeight="bold" fill="#0F2B4D" letterSpacing="1.5">
        <textPath href="#topArc" startOffset="8%">HUDSON GROUP OF SCHOOLS</textPath>
      </text>

      {/* Curved bottom text */}
      <text fontSize="8.5" fill="#E85D54" letterSpacing="1">
        <textPath href="#bottomArc" startOffset="12%">HARD WORK IS THE SECRET OF SUCCESS</textPath>
      </text>

      {/* HGS emblem in centre */}
      <text x="80" y="72" textAnchor="middle" fontSize="20" fontWeight="900" fill="#0F2B4D" letterSpacing="1">HGS</text>
      <text x="80" y="86" textAnchor="middle" fontSize="8" fill="#0F2B4D" letterSpacing="0.5">Excellence</text>
      <text x="80" y="95" textAnchor="middle" fontSize="8" fill="#0F2B4D" letterSpacing="0.5">Through Learning</text>

      {/* Star decorations in red */}
      {[0, 60, 120, 180, 240, 300].map((deg, i) => {
        const rad = (deg * Math.PI) / 180
        const x   = 80 + 68 * Math.cos(rad)
        const y   = 80 + 68 * Math.sin(rad)
        return <circle key={i} cx={x} cy={y} r="2" fill="#E85D54" />
      })}
    </svg>
  )
}

// ── SCORE KEY / RATING KEY constants ─────────────────────────────────────────

const SCORE_KEY = [
  { range: "80 – 100", grade: "Distinction", remark: "A" },
  { range: "70 – 79",  grade: "Credit",      remark: "B" },
  { range: "50 – 69",  grade: "Merit",       remark: "C" },
  { range: "40 – 49",  grade: "Pass",        remark: "D" },
  { range: "0 – 39",   grade: "Fair",        remark: "F" },
]

const RATING_KEY = [
  { value: 5, label: "Excellent" },
  { value: 4, label: "Very Good" },
  { value: 3, label: "Good"      },
  { value: 2, label: "Fair"      },
  { value: 1, label: "Poor"      },
]

// ─────────────────────────────────────────────────────────────────────────────

export default function PrintableReportCard({ data }: { data: PrintReportData }) {
  const { scores, traitRatings } = data

  // Basic 7-9 / Unbasic 2 are marked 15 / 15 / 70; all other classes 20 / 20 / 60.
  const markScheme = getMarkScheme(data.className)

  const filledScores  = scores.filter((s) => s.total !== null)
  const totalAchieved = filledScores.reduce((a, s) => a + (s.total ?? 0), 0)
  const totalPossible = filledScores.length * markScheme.totalMax
  const averageScore  = filledScores.length > 0 ? Math.round(totalAchieved / filledScores.length) : 0
  const overallGrade  = getGradePrint(averageScore)

  // Nursery 1 – 3 are not ranked: the position cell is replaced by an A – E
  // grade. Derived from className here so every surface that prints this card
  // (teacher, admin approval, student results) behaves identically.
  const showLetterGrade = usesLetterGrade(data.className)
  const letterGrade     = showLetterGrade ? getLetterGrade(averageScore) : null

  return (
    <div className="printable-report-card">

      {/* ── 1. HEADER ── */}
      <div className="prc-header">
        <div className="prc-school-row">
          <div className="prc-logo-wrap">
            <Image
              src="/images/hudson-logo.png"
              alt="Hudson Group of Schools Logo"
              width={72}
              height={72}
              className="prc-logo"
            />
          </div>
          <div className="prc-school-info">
            <h1 className="prc-school-name">{SCHOOL_NAME}</h1>
            <p className="prc-school-address">{SCHOOL_ADDRESS}</p>
            <p className="prc-school-motto">Motto: Hard Work is the Secret of Success</p>
            <p className="prc-card-title">ACADEMIC PROGRESS REPORT CARD</p>
          </div>
          {data.signatureUrl && (
            <div className="prc-sig-right">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={data.signatureUrl} alt="Signature" className="prc-sig-img" />
              <p className="prc-sig-caption">Class Teacher&apos;s Signature</p>
            </div>
          )}
        </div>

        {/* Student info strip */}
        <div className="prc-info-strip">
          <div className="prc-info-cell">
            <span className="prc-info-label">Student Name</span>
            <span className="prc-info-value">{data.studentName || "—"}</span>
          </div>
          {data.studentId && (
            <div className="prc-info-cell">
              <span className="prc-info-label">Student ID</span>
              <span className="prc-info-value">{data.studentId}</span>
            </div>
          )}
          <div className="prc-info-cell">
            <span className="prc-info-label">Class</span>
            <span className="prc-info-value">{data.className}</span>
          </div>
          <div className="prc-info-cell">
            <span className="prc-info-label">Session</span>
            <span className="prc-info-value">{data.sessionName}</span>
          </div>
          <div className="prc-info-cell">
            <span className="prc-info-label">Term</span>
            <span className="prc-info-value">{data.term}</span>
          </div>
          {data.attendance != null && (
            <div className="prc-info-cell">
              <span className="prc-info-label">Attendance</span>
              <span className="prc-info-value">{data.attendance} days</span>
            </div>
          )}
          {data.totalStudents != null && (
            <div className="prc-info-cell">
              <span className="prc-info-label">No. in Class</span>
              <span className="prc-info-value">{data.totalStudents}</span>
            </div>
          )}
          {data.nextTermBegins && (
            <div className="prc-info-cell">
              <span className="prc-info-label">Next Term Begins</span>
              <span className="prc-info-value">{data.nextTermBegins}</span>
            </div>
          )}
          {data.nextTermFees && (
            <div className="prc-info-cell">
              <span className="prc-info-label">Next Term Fees</span>
              <span className="prc-info-value">
                {data.nextTermFees.startsWith("₦") ? data.nextTermFees : `₦${data.nextTermFees}`}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ── 2. ACADEMIC TABLE ── */}
      <div className="prc-section">
        <h2 className="prc-section-title">Academic Performance</h2>
        <table className="prc-table">
          <thead>
            <tr className="prc-thead-row">
              <th className="prc-th prc-th-left">Subject</th>
              <th className="prc-th">1st CA ({markScheme.ca1Max})</th>
              <th className="prc-th">2nd CA ({markScheme.ca2Max})</th>
              <th className="prc-th">Exam ({markScheme.examMax})</th>
              <th className="prc-th">Total ({markScheme.totalMax})</th>
              <th className="prc-th">Grade</th>
              <th className="prc-th prc-th-left">Remark</th>
            </tr>
          </thead>
          <tbody>
            {scores.map((row, i) => (
              <tr key={i} className={i % 2 !== 0 ? "prc-tr-alt" : ""}>
                <td className="prc-td prc-td-bold">{row.subject_name}</td>
                <td className="prc-td prc-td-center">{row.ca1   ?? "—"}</td>
                <td className="prc-td prc-td-center">{row.ca2   ?? "—"}</td>
                <td className="prc-td prc-td-center">{row.exam  ?? "—"}</td>
                <td className="prc-td prc-td-center prc-td-bold">{row.total ?? "—"}</td>
                <td className="prc-td prc-td-center">
                  {row.total !== null && (
                    <span className={`prc-grade-badge ${gradeColorClass(row.grade)}`}>{row.grade}</span>
                  )}
                </td>
                <td className="prc-td prc-td-muted">{row.remark}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Summary row */}
        <div className="prc-summary">
          <div className="prc-summary-cell">
            <span className="prc-summary-label">Total Score</span>
            <span className="prc-summary-value">{totalAchieved} / {totalPossible}</span>
          </div>
          <div className="prc-summary-cell">
            <span className="prc-summary-label">Average</span>
            <span className="prc-summary-value">{averageScore}%</span>
          </div>
          {showLetterGrade ? (
            <div className="prc-summary-cell">
              <span className="prc-summary-label">Grade</span>
              <span className="prc-summary-value">{filledScores.length > 0 ? letterGrade : "—"}</span>
            </div>
          ) : data.position != null && (
            <div className="prc-summary-cell">
              <span className="prc-summary-label">Position in Class</span>
              <span className="prc-summary-value">{formatOrdinal(data.position)}</span>
              {data.totalRanked != null && (
                <span className="prc-summary-sub">out of {data.totalRanked}</span>
              )}
            </div>
          )}
          <div className="prc-summary-cell">
            <span className="prc-summary-label">Overall Grade</span>
            <span className="prc-summary-value">{overallGrade}</span>
          </div>
        </div>

        {/* Grading key */}
          <div className="prc-key">
            <span className="prc-key-label">Grading Key: </span>
            {SCORE_KEY.map((k, i) => (
              <span key={k.grade} className="prc-key-item">
                <strong>{k.grade}</strong> ({k.remark}) = {k.range}{i < SCORE_KEY.length - 1 ? "  |  " : ""}
              </span>
            ))}
          </div>
      </div>

      {/* ── 3. BEHAVIOURAL TRAITS ── */}
      {traitRatings && Object.keys(traitRatings).length > 0 && (
        <div className="prc-section prc-section-border">
          <h2 className="prc-section-title">Affective / Behavioural Traits</h2>
          <div className="prc-traits-grid">
            {Object.entries(traitRatings).map(([trait, rating]) => (
              <div key={trait} className="prc-trait-row">
                <span className="prc-trait-name">{trait}</span>
                <div className="prc-trait-dots">
                  {[1, 2, 3, 4, 5].map((v) => (
                    <span key={v} className={`prc-trait-dot ${(rating as number) >= v ? "prc-dot-filled" : "prc-dot-empty"}`}>
                      {v}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="prc-key prc-key-sm">
            <span className="prc-key-label">Rating Key: </span>
            {RATING_KEY.map((k, i) => (
              <span key={k.value} className="prc-key-item">
                <strong>{k.value}</strong> = {k.label}{i < RATING_KEY.length - 1 ? "  |  " : ""}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── 4. REMARKS ── */}
      {(data.teacherRemark || data.headTeacherRemark) && (
        <div className="prc-section prc-section-border prc-remarks">
          {data.teacherRemark && (
            <div className="prc-remark-col">
              <p className="prc-remark-label">Class Teacher&apos;s Remark</p>
              <p className="prc-remark-text">{data.teacherRemark}</p>
            </div>
          )}
        <div className="prc-remark-col">
          <p className="prc-remark-label">Head Teacher&apos;s Remark</p>
          <p className="prc-remark-text">{data.headTeacherRemark}</p>
        </div>
        </div>
      )}

      {/* ── 5. SIGNATURE + STAMP FOOTER ── */}
      <div className="prc-footer">
        {/* Class teacher signature */}
        <div className="prc-sig-block">
          {data.signatureUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.signatureUrl} alt="Class Teacher Signature" className="prc-sig-footer-img" />
          ) : (
            <div className="prc-sig-line" />
          )}
          <p className="prc-sig-name">Class Teacher&apos;s Signature</p>
        </div>

        {/* Head teacher signature */}
        <div className="prc-sig-block">
          <div className="prc-sig-line" />
          <p className="prc-sig-name">Head Teacher&apos;s Signature</p>
          <p className="prc-sig-sub">Hudson Group of Schools</p>
        </div>

        {/* School stamp */}
        <div className="prc-stamp-block">
          <SchoolStamp />
          <p className="prc-stamp-caption">Official Stamp</p>
        </div>
      </div>

      {/* ── PRINT-ONLY CSS ── */}
      <style>{`
        /* ── Screen base ────────────────────────────────── */
        .printable-report-card {
          font-family: 'Segoe UI', Arial, sans-serif;
          font-size: 13px;
          color: #1a202c;
          background: #fff;
        }

        /* Header */
        .prc-header { border-bottom: 2px solid #0F2B4D; padding: 16px 20px 12px; }
        .prc-school-row { display: flex; align-items: flex-start; gap: 14px; }
        .prc-logo-wrap { flex-shrink: 0; }
        .prc-logo { width: 72px; height: 72px; border-radius: 50%; object-fit: cover; border: 2px solid #0F2B4D; }
        .prc-school-info { flex: 1; }
        .prc-school-name { font-size: 15px; font-weight: 900; text-transform: uppercase; color: #0F2B4D; letter-spacing: 0.5px; line-height: 1.2; }
        .prc-school-address { font-size: 11px; color: #4a5568; margin-top: 2px; }
        .prc-school-motto { font-size: 10px; color: #718096; font-style: italic; margin-top: 1px; }
        .prc-card-title { font-size: 11px; font-weight: 700; color: #0F2B4D; text-transform: uppercase; letter-spacing: 1px; margin-top: 4px; border-top: 1px solid #A8D9D9; padding-top: 4px; }
        .prc-sig-right { text-align: right; }
        .prc-sig-img { height: 48px; object-fit: contain; opacity: 0.8; }
        .prc-sig-caption { font-size: 9px; color: #718096; margin-top: 2px; }

        /* Info strip */
        .prc-info-strip { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px 16px; margin-top: 12px; border-top: 1px solid #A8D9D9; padding-top: 10px; }
        .prc-info-cell { display: flex; flex-direction: column; }
        .prc-info-wide { grid-column: span 2; }
        .prc-info-label { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; color: #718096; }
        .prc-info-value { font-size: 13px; font-weight: 600; color: #1a202c; }

        /* Sections */
        .prc-section { padding: 12px 20px; }
        .prc-section-border { border-top: 1px solid #e2e8f0; }
        .prc-section-title { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 1.2px; color: #0F2B4D; margin-bottom: 8px; border-bottom: 1.5px solid #A8D9D9; padding-bottom: 4px; }

        /* Table */
        .prc-table { width: 100%; border-collapse: collapse; }
        .prc-thead-row { background: #0F2B4D; color: #fff; }
        .prc-th { padding: 6px 10px; font-size: 10px; font-weight: 700; text-align: center; border: 1px solid #0F2B4D; }
        .prc-th-left { text-align: left; }
        .prc-td { padding: 5px 10px; font-size: 12px; border: 1px solid #e2e8f0; }
        .prc-td-center { text-align: center; }
        .prc-td-bold { font-weight: 600; }
        .prc-td-muted { color: #718096; font-size: 11px; }
        .prc-tr-alt { background: #eff6ff; }

        /* Grade badges */
        .prc-grade-badge { display: inline-block; padding: 1px 6px; border-radius: 4px; font-size: 10px; font-weight: 700; }
        .grade-distinction { background: #dcfce7; color: #166534; }
        .grade-credit      { background: #dbeafe; color: #1e40af; }
        .grade-merit       { background: #fef9c3; color: #92400e; }
        .grade-pass        { background: #ffedd5; color: #9a3412; }
        .grade-fair        { background: #fee2e2; color: #991b1b; }

        /* Summary */
        .prc-summary { display: flex; gap: 12px; margin-top: 10px; }
        .prc-summary-cell { flex: 1; border: 1px solid #A8D9D9; background: #E8F5F5; border-radius: 6px; padding: 8px 12px; text-align: center; }
        .prc-summary-label { display: block; font-size: 9px; text-transform: uppercase; letter-spacing: 0.8px; color: #64748b; }
        .prc-summary-value { display: block; font-size: 15px; font-weight: 800; color: #0F2B4D; margin-top: 2px; }
        .prc-summary-sub { display: block; font-size: 9px; color: #64748b; }

        /* Key */
        .prc-key { margin-top: 8px; font-size: 10px; color: #64748b; }
        .prc-key-sm { font-size: 10px; }
        .prc-key-label { font-weight: 700; color: #1a202c; }
        .prc-key-item { margin-left: 4px; }

        /* Traits */
        .prc-traits-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
        .prc-trait-row { display: flex; align-items: center; justify-content: space-between; border: 1px solid #e2e8f0; border-radius: 5px; background: #f8fafc; padding: 5px 10px; }
        .prc-trait-name { font-size: 12px; font-weight: 500; }
        .prc-trait-dots { display: flex; gap: 4px; }
        .prc-trait-dot { width: 22px; height: 22px; border-radius: 4px; font-size: 10px; font-weight: 700; border: 1px solid #cbd5e1; display: flex; align-items: center; justify-content: center; }
        .prc-dot-filled { background: #0F2B4D; color: #fff; border-color: #0F2B4D; }
        .prc-dot-empty  { background: #f8fafc; color: #94a3b8; }

        /* Remarks */
        .prc-remarks { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .prc-remark-col {}
        .prc-remark-label { font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; color: #0F2B4D; margin-bottom: 4px; }
        .prc-remark-text { font-size: 12px; font-style: italic; background: #E8F5F5; border: 1px solid #A8D9D9; border-radius: 5px; padding: 8px 10px; min-height: 52px; color: #1a202c; }

        /* Footer */
        .prc-footer { border-top: 2px solid #0F2B4D; padding: 12px 20px; display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; background: #E8F5F5; }
        .prc-sig-block { display: flex; flex-direction: column; align-items: center; gap: 4px; }
        .prc-sig-line { width: 120px; border-bottom: 1.5px dashed #0F2B4D; height: 36px; }
        .prc-sig-footer-img { height: 36px; object-fit: contain; }
        .prc-sig-name { font-size: 10px; font-weight: 700; color: #0F2B4D; text-align: center; margin-top: 2px; }
        .prc-sig-sub  { font-size: 9px; color: #64748b; text-align: center; }
        .prc-stamp-block { display: flex; flex-direction: column; align-items: center; }
        .prc-stamp-caption { font-size: 9px; color: #64748b; margin-top: 2px; }

        /* ── Print media ──────────────────────────────── */
        @media print {
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .printable-report-card {
            font-size: 9.5px;
            page-break-inside: avoid;
            break-inside: avoid;
          }
          .prc-header { padding: 8px 14px 8px; }
          .prc-logo { width: 54px !important; height: 54px !important; }
          .prc-school-name { font-size: 12px; }
          .prc-info-value  { font-size: 10px; }
          .prc-info-strip  { margin-top: 8px; padding-top: 7px; gap: 5px 10px; }
          .prc-section     { padding: 7px 14px; }
          .prc-th          { padding: 4px 6px; font-size: 9px; }
          .prc-td          { padding: 3px 6px; font-size: 10px; }
          .prc-td-muted    { font-size: 9px; }
          .prc-summary     { margin-top: 6px; gap: 8px; }
          .prc-summary-cell { padding: 5px 8px; }
          .prc-summary-value { font-size: 12px; }
          .prc-summary-label { font-size: 8px; }
          .prc-summary-sub   { font-size: 7.5px; }
          .prc-key         { margin-top: 5px; font-size: 9px; }
          .prc-trait-row   { padding: 3px 7px; }
          .prc-trait-dot   { width: 18px; height: 18px; font-size: 9px; }
          .prc-remark-text { padding: 5px 8px; min-height: 36px; font-size: 11px; }
          .prc-footer      { padding: 8px 14px; }
          .prc-sig-line    { height: 28px; }
          .prc-thead-row   { background: #0F2B4D !important; color: #fff !important; }
          .prc-tr-alt      { background: #E8F5F5 !important; }
          .prc-summary-cell { background: #E8F5F5 !important; }
          .prc-remark-text  { background: #E8F5F5 !important; }
          .prc-footer       { background: #E8F5F5 !important; }
          .prc-dot-filled   { background: #0F2B4D !important; color: #fff !important; }
          .grade-distinction { background: #dcfce7 !important; color: #166534 !important; }
          .grade-credit      { background: #dbeafe !important; color: #1e40af !important; }
          .grade-merit       { background: #fef9c3 !important; color: #92400e !important; }
          .grade-pass        { background: #ffedd5 !important; color: #9a3412 !important; }
          .grade-fair        { background: #fee2e2 !important; color: #991b1b !important; }
        }
      `}</style>
    </div>
  )
}
