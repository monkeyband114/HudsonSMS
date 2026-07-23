"use client"

import { useRef } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Printer } from "lucide-react"
import type { ReportCardData, StudentScore } from "./types"
import { SCHOOL_ADDRESS } from "@/lib/school"

// Behavioral domains for Template A (Pre-K / KG)
const BEHAVIORAL_DOMAINS = [
  {
    domain: "Social & Emotional Development",
    skills: [
      "Works well with others",
      "Respects classmates and teachers",
      "Manages emotions appropriately",
      "Shows kindness and empathy",
    ],
  },
  {
    domain: "Language & Literacy",
    skills: [
      "Recognises letters of the alphabet",
      "Listens and follows instructions",
      "Participates in storytelling",
      "Expresses ideas verbally",
    ],
  },
  {
    domain: "Mathematics & Numeracy",
    skills: [
      "Counts objects up to 20",
      "Recognises basic shapes",
      "Understands patterns",
      "Sorts and classifies objects",
    ],
  },
  {
    domain: "Physical Development",
    skills: [
      "Demonstrates fine motor skills",
      "Participates in physical activities",
      "Handles tools (pencil, scissors) correctly",
      "Shows body coordination",
    ],
  },
  {
    domain: "Creative Arts",
    skills: [
      "Engages in drawing and colouring",
      "Participates in music and movement",
      "Shows creativity in activities",
      "Follows directions in art tasks",
    ],
  },
]

const RATING_LABELS: Record<string, string> = {
  E: "Excellent",
  G: "Good",
  S: "Satisfactory",
  N: "Needs Improvement",
}

interface TemplateAProps {
  data: ReportCardData
}

export default function TemplateA({ data }: TemplateAProps) {
  const printRef = useRef<HTMLDivElement>(null)

  function handlePrint() {
    window.print()
  }

  return (
    <div className="space-y-4">
      {/* Print button — hidden during actual printing */}
      <div className="flex justify-end print:hidden">
        <Button onClick={handlePrint} className="gap-2">
          <Printer className="h-4 w-4" />
          Print All Report Cards
        </Button>
      </div>

      <div ref={printRef} className="space-y-8">
        {data.students.map((student, idx) => (
          <SingleTemplateA
            key={student.studentId}
            student={student}
            data={data}
            pageBreak={idx > 0}
          />
        ))}
      </div>

      <style>{`
        @media print {
          .print\\:hidden { display: none !important; }
          .page-break { page-break-before: always; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>
    </div>
  )
}

function SingleTemplateA({
  student,
  data,
  pageBreak,
}: {
  student: StudentScore
  data: ReportCardData
  pageBreak: boolean
}) {
  // For Template A, scores map to ratings: A1–A2 → E, B2–B3 → G, C4–C6 → S, below → N
  function ratingFromScore(total: number | null): string {
    if (total === null) return "N"
    if (total >= 75) return "E"
    if (total >= 60) return "G"
    if (total >= 45) return "S"
    return "N"
  }

  return (
    <div
      className={`bg-white border border-border rounded-lg overflow-hidden shadow-sm ${pageBreak ? "page-break" : ""}`}
    >
      {/* Header */}
      <div className="bg-primary text-primary-foreground px-6 py-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold">{data.schoolName}</h2>
            <p className="text-xs opacity-80">{SCHOOL_ADDRESS}</p>
            <p className="text-sm opacity-80">Early Childhood Report Card</p>
          </div>
          <div className="text-right text-sm opacity-90">
            <p>{data.sessionName}</p>
            <p>{data.term}</p>
          </div>
        </div>
      </div>

      {/* Student info */}
      <div className="px-6 py-4 border-b bg-muted/30">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground text-xs uppercase tracking-wide">Student Name</p>
            <p className="font-semibold text-foreground">{student.studentName}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs uppercase tracking-wide">Class</p>
            <p className="font-semibold text-foreground">{data.className}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs uppercase tracking-wide">Admission No.</p>
            <p className="font-semibold text-foreground">{student.admissionNumber || "—"}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs uppercase tracking-wide">Gender</p>
            <p className="font-semibold text-foreground capitalize">{student.gender || "—"}</p>
          </div>
        </div>
      </div>

      {/* Rating key */}
      <div className="px-6 py-3 border-b bg-blue-50 flex flex-wrap gap-4 text-xs">
        {Object.entries(RATING_LABELS).map(([key, label]) => (
          <span key={key} className="flex items-center gap-1.5">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded font-bold text-white bg-primary text-[10px]">
              {key}
            </span>
            <span className="text-muted-foreground">{label}</span>
          </span>
        ))}
      </div>

      {/* Behavioral domains */}
      <div className="px-6 py-4 space-y-5">
        {BEHAVIORAL_DOMAINS.map((domain) => {
          // Find matching subject scores if any; otherwise use default rating N
          const relatedSubject = student.scores.find((s) =>
            s.subjectName.toLowerCase().includes(domain.domain.split(" ")[0].toLowerCase())
          )
          const domainRating = relatedSubject
            ? ratingFromScore(relatedSubject.total)
            : "S"

          return (
            <div key={domain.domain}>
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-semibold text-sm text-foreground">{domain.domain}</h4>
                <Badge
                  className={`text-xs font-bold ${
                    domainRating === "E"
                      ? "bg-green-100 text-green-800"
                      : domainRating === "G"
                      ? "bg-blue-100 text-blue-800"
                      : domainRating === "S"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-red-100 text-red-800"
                  }`}
                >
                  {domainRating} — {RATING_LABELS[domainRating]}
                </Badge>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-1 gap-x-4">
                {domain.skills.map((skill) => (
                  <div key={skill} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <div
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        domainRating === "E"
                          ? "bg-green-500"
                          : domainRating === "G"
                          ? "bg-blue-500"
                          : domainRating === "S"
                          ? "bg-amber-500"
                          : "bg-red-400"
                      }`}
                    />
                    {skill}
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {/* Teacher's remark */}
      <div className="px-6 py-4 border-t">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Class Teacher&apos;s Remark</p>
            <div className="h-12 border-b border-dashed border-border" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Principal&apos;s Signature</p>
            <div className="h-12 border-b border-dashed border-border" />
          </div>
        </div>
      </div>
    </div>
  )
}
