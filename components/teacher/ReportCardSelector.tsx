"use client"

import { useMemo } from "react"
import TemplateA from "./TemplateA"
import TemplateB from "./TemplateB"
import type { ReportCardData } from "./types"

// Classes that use the behavioral/skill-based Template A
const TEMPLATE_A_CLASSES = [
  "pre kindergarten",
  "pre-kindergarten",
  "pre kg",
  "pre-kg",
  "kindergarten 1a",
  "kindergarten 1b",
  "kg 1a",
  "kg 1b",
]

function normalise(name: string): string {
  return name.trim().toLowerCase()
}

interface ReportCardSelectorProps {
  data: ReportCardData
}

export default function ReportCardSelector({ data }: ReportCardSelectorProps) {
  const template = useMemo(() => {
    const norm = normalise(data.className)
    return TEMPLATE_A_CLASSES.includes(norm) ? "A" : "B"
  }, [data.className])

  if (template === "A") return <TemplateA data={data} />
  return <TemplateB data={data} />
}
