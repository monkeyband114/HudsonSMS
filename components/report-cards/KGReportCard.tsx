"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Loader2, Save } from "lucide-react"
import type { KGAssessment, KGRating, StudentScore, ReportCardData } from "@/components/teacher/types"
import { SCHOOL_NAME, SCHOOL_ADDRESS } from "@/lib/school"

// EXACT REPLICA OF THE PHYSICAL CARD IN THE IMAGE
const LEFT_SECTIONS = [
  {
    title: "LANGUAGE:",
    subsections: [
      {
        subtitle: "Comprehension",
        skills: [
          "Understands spoken language",
          "Enjoys listening to stories and poems",
        ],
      },
      {
        subtitle: "Expression",
        skills: [
          "Speaks in group with confidence",
          "Expresses feelings and ideas",
        ],
      },
    ],
  },
  {
    title: "READING READINESS",
    skills: [
      "Has left to right progression",
      "Identifies shapes",
      "Identifies Colours",
      "Recognizes name",
      "Knows sounds of letters introduced",
    ],
  },
  {
    title: "MATHS READINESS",
    skills: [
      "Counts by rote as introduced",
      "Recognizes numbers introduced",
      "Counts objects to 10",
      "Counts objects to 20",
      "Orders numbers to 10",
      "Orders numbers to 10",
      "Understands the concept '0'",
      "Masters concepts introduced",
      "(More, less, shorter, longer, e.t.c)",
    ],
  },
]

const RIGHT_SECTIONS = [
  {
    title: "PHYSICAL/HEALTH HABITS",
    skills: ["Motor skills", "Participation"],
  },
  {
    title: "FINE MOTOR SKILLS",
    skills: [
      "Holds pencil appropriately",
      "Colours within lines",
      "Traces over a given line",
      "Writes own name",
      "Writes letters and numbers introduced",
      "Uses scissors appropriately",
    ],
  },
  {
    title: "MUSIC AND ARTS",
    skills: [
      "Participates in group music activities",
      "Shows creativity",
      "Enjoys arts and craft",
    ],
  },
  {
    title: "WORK/SOCIAL HABITS",
    skills: [
      "Listens well and follows directions",
      "Completes tasks",
      "Work independently",
      "Begins and completes work promptly",
      "Puts effort into his/her work",
      "Works neatly",
      "Accepts to clean up and put away games",
    ],
  },
]

interface KGReportCardProps {
  student: StudentScore
  data: ReportCardData
}

export default function KGReportCard({ student, data }: KGReportCardProps) {
  const [assessment, setAssessment] = useState<KGAssessment | null>(null)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchAssessment()
  }, [student.studentId])

  async function fetchAssessment() {
    setLoading(true)
    const supabase = createClient()

    // Get active session
    const { data: session } = await supabase
      .from("academic_sessions")
      .select("id, term")
      .eq("is_active", true)
      .single()

    if (!session) {
      setLoading(false)
      return
    }

    // Try to fetch existing assessment
    const { data: existing } = await supabase
      .from("kg_assessments")
      .select("*")
      .eq("student_id", student.studentId)
      .eq("session_id", session.id)
      .eq("term", session.term)
      .single()

    if (existing) {
      setAssessment({
        studentId: existing.student_id,
        classId: existing.class_id,
        sessionId: existing.session_id,
        term: existing.term,
        leftSections: existing.left_sections,
        rightSections: existing.right_sections,
        generalComments: existing.general_comments || "",
        classTeacher: existing.class_teacher || "",
        headTeacher: existing.head_teacher || "",
        nextTermBegins: existing.next_term_begins || "",
        fees: existing.fees || "",
      })
    } else {
      // Initialize blank assessment
      setAssessment({
        studentId: student.studentId,
        classId: "",
        sessionId: session.id,
        term: session.term,
        leftSections: LEFT_SECTIONS.map((section) => ({
          title: section.title,
          subsections: section.subsections?.map((sub) => ({
            subtitle: sub.subtitle,
            skills: sub.skills.map((skill) => ({ skill, rating: "" })),
          })),
          skills: section.skills?.map((skill) => ({ skill, rating: "" })),
        })),
        rightSections: RIGHT_SECTIONS.map((section) => ({
          title: section.title,
          skills: section.skills.map((skill) => ({ skill, rating: "" })),
        })),
        generalComments: "",
        classTeacher: "",
        headTeacher: "",
        nextTermBegins: "",
        fees: "",
      })
    }

    setLoading(false)
  }

  async function handleSave() {
    if (!assessment) return
    setSaving(true)

    const supabase = createClient()

    const payload = {
      student_id: assessment.studentId,
      class_id: assessment.classId,
      session_id: assessment.sessionId,
      term: assessment.term,
      left_sections: assessment.leftSections,
      right_sections: assessment.rightSections,
      general_comments: assessment.generalComments,
      class_teacher: assessment.classTeacher,
      head_teacher: assessment.headTeacher,
      next_term_begins: assessment.nextTermBegins,
      fees: assessment.fees,
    }

    const { error } = await supabase
      .from("kg_assessments")
      .upsert(payload, {
        onConflict: "student_id,session_id,term",
      })

    if (!error) {
      alert("Assessment saved successfully!")
    } else {
      console.error("[v0] Save error:", error)
      alert("Failed to save assessment.")
    }

    setSaving(false)
  }

  function updateRating(
    side: "left" | "right",
    sectionIdx: number,
    skillIdx: number,
    rating: KGRating,
    subsectionIdx?: number
  ) {
    if (!assessment) return

    const newAssessment = { ...assessment }

    if (side === "left") {
      const section = newAssessment.leftSections[sectionIdx]
      if (subsectionIdx !== undefined && section.subsections) {
        section.subsections[subsectionIdx].skills[skillIdx].rating = rating
      } else if (section.skills) {
        section.skills[skillIdx].rating = rating
      }
    } else {
      const section = newAssessment.rightSections[sectionIdx]
      if (section.skills) {
        section.skills[skillIdx].rating = rating
      }
    }

    setAssessment(newAssessment)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!assessment) return null

  return (
    <Card className="shadow-md print:shadow-none">
      <CardContent className="p-8 space-y-6">
        {/* Header */}
        <div className="text-center border-b pb-4">
          <h1 className="text-xl font-bold text-foreground uppercase">
            {SCHOOL_NAME}
          </h1>
          <p className="text-xs text-muted-foreground mt-1">{SCHOOL_ADDRESS}</p>
          <p className="text-sm text-muted-foreground mt-1">Progress Report From</p>
        </div>

        {/* Student info + grading scale */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-b pb-4">
          <div className="space-y-2 text-sm">
            <div className="flex gap-2">
              <span className="font-semibold text-foreground">NAME:</span>
              <span className="text-foreground">{student.studentName}</span>
            </div>
            <div className="flex gap-2">
              <span className="font-semibold text-foreground">Satisfactory:</span>
              <span className="text-muted-foreground">S-Satisfactory</span>
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex gap-2">
              <span className="font-semibold text-foreground">CLASS:</span>
              <span className="text-foreground">{data.className}</span>
            </div>
            <div className="flex gap-2">
              <span className="font-semibold text-foreground">P-Progressing</span>
            </div>
            <div className="flex gap-2">
              <span className="font-semibold text-foreground">N/D-Needs more time to develop</span>
            </div>
            <div className="flex gap-2">
              <span className="text-muted-foreground text-xs">No mark=Not evaluated at this stage</span>
            </div>
          </div>
        </div>

        {/* Two-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 border-b pb-6">
          {/* LEFT COLUMN */}
          <div className="space-y-6">
            {assessment.leftSections.map((section, sectionIdx) => (
              <div key={sectionIdx} className="space-y-2">
                <h3 className="font-bold text-sm text-foreground underline">{section.title}</h3>
                {section.subsections ? (
                  section.subsections.map((sub, subIdx) => (
                    <div key={subIdx} className="space-y-1">
                      <p className="text-xs italic text-muted-foreground">{sub.subtitle}</p>
                      {sub.skills.map((skillRating, skillIdx) => (
                        <SkillRow
                          key={skillIdx}
                          skill={skillRating.skill}
                          rating={skillRating.rating}
                          onChange={(r) => updateRating("left", sectionIdx, skillIdx, r, subIdx)}
                        />
                      ))}
                    </div>
                  ))
                ) : section.skills ? (
                  section.skills.map((skillRating, skillIdx) => (
                    <SkillRow
                      key={skillIdx}
                      skill={skillRating.skill}
                      rating={skillRating.rating}
                      onChange={(r) => updateRating("left", sectionIdx, skillIdx, r)}
                    />
                  ))
                ) : null}
              </div>
            ))}
          </div>

          {/* RIGHT COLUMN */}
          <div className="space-y-6">
            {assessment.rightSections.map((section, sectionIdx) => (
              <div key={sectionIdx} className="space-y-2">
                <h3 className="font-bold text-sm text-foreground underline">{section.title}</h3>
                {section.skills?.map((skillRating, skillIdx) => (
                  <SkillRow
                    key={skillIdx}
                    skill={skillRating.skill}
                    rating={skillRating.rating}
                    onChange={(r) => updateRating("right", sectionIdx, skillIdx, r)}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Bottom section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* General comments */}
          <div className="space-y-2">
            <Label className="font-bold text-sm text-foreground uppercase">General Comments:</Label>
            <Textarea
              rows={6}
              value={assessment.generalComments}
              onChange={(e) => setAssessment({ ...assessment, generalComments: e.target.value })}
              className="resize-none border-border"
            />
          </div>

          {/* Right footer */}
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="font-semibold text-xs text-foreground uppercase">Class Teacher:</Label>
              <div className="border-b border-dotted border-border pb-1">
                <Input
                  value={assessment.classTeacher}
                  onChange={(e) => setAssessment({ ...assessment, classTeacher: e.target.value })}
                  className="border-0 px-0 h-auto text-sm focus-visible:ring-0"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="font-semibold text-xs text-foreground uppercase">Head Teacher:</Label>
              <div className="border-b border-dotted border-border pb-1">
                <Input
                  value={assessment.headTeacher}
                  onChange={(e) => setAssessment({ ...assessment, headTeacher: e.target.value })}
                  className="border-0 px-0 h-auto text-sm focus-visible:ring-0"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="font-semibold text-xs text-foreground uppercase">Next Term Begins:</Label>
              <div className="border-b border-dotted border-border pb-1">
                <Input
                  value={assessment.nextTermBegins}
                  onChange={(e) => setAssessment({ ...assessment, nextTermBegins: e.target.value })}
                  className="border-0 px-0 h-auto text-sm focus-visible:ring-0"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="font-semibold text-xs text-foreground uppercase">Fees:</Label>
              <div className="border-b border-dotted border-border pb-1">
                <Input
                  value={assessment.fees}
                  onChange={(e) => setAssessment({ ...assessment, fees: e.target.value })}
                  className="border-0 px-0 h-auto text-sm focus-visible:ring-0"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Save button */}
        <div className="flex justify-end pt-4">
          <Button onClick={handleSave} disabled={saving} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? "Saving..." : "Save Assessment"}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function SkillRow({
  skill,
  rating,
  onChange,
}: {
  skill: string
  rating: KGRating
  onChange: (rating: KGRating) => void
}) {
  const options: KGRating[] = ["S", "P", "N/D"]

  return (
    <div className="flex items-start justify-between gap-3 py-0.5">
      <span className="text-xs text-foreground leading-relaxed flex-1">{skill}</span>
      <div className="flex items-center gap-1 shrink-0">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={`w-5 h-5 border border-border rounded flex items-center justify-center text-[10px] font-semibold transition-colors ${
              rating === opt
                ? "bg-primary text-primary-foreground"
                : "bg-background text-muted-foreground hover:bg-muted"
            }`}
          >
            {rating === opt ? "✓" : ""}
          </button>
        ))}
      </div>
    </div>
  )
}
