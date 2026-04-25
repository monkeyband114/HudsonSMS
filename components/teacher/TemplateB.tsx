"use client"

import PrimaryReportCard from "@/components/report-cards/PrimaryReportCard"
import type { ReportCardData } from "./types"

interface TemplateBProps {
  data: ReportCardData
}

/**
 * TemplateB — Subject-based report card (Primary classes).
 * Delegates all rendering and data management to PrimaryReportCard.
 */
export default function TemplateB({ data }: TemplateBProps) {
  return (
    <PrimaryReportCard
      classId={data.classId}
      className={data.className}
      sessionId={data.sessionId}
      sessionName={data.sessionName}
      term={data.term}
      totalInClass={data.students.length}
      students={data.students}
      initialTraits={data.initialTraits ?? []}
      initialSignatureUrl={data.initialSignatureUrl ?? null}
      initialNextTerm={data.initialNextTerm ?? null}
      initialFees={data.initialFees ?? null}
    />
  )
}
