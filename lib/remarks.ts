/**
 * Report card remark generation
 * -----------------------------
 * Two generators that must never read like the same person wrote them:
 *
 *   Class teacher — first person, from inside the classroom. Talks about
 *     subjects, effort and day-to-day conduct. Warm and specific.
 *   Head teacher  — institutional "we", from the school's vantage point.
 *     Talks about standing in the class, expectations and next steps with
 *     the family. Never mentions individual subjects.
 *
 * The two voices draw on completely separate phrase pools, so a parent
 * reading both sees two genuine perspectives rather than one sentence
 * reworded.
 *
 * Variation is seeded from the student's name, not randomised, so:
 *   - pressing "Auto-generate" twice gives the same text
 *   - two children in the same grade band do not get identical remarks
 *
 * Pronouns are avoided throughout — the school records a gender field but
 * it is frequently blank, and a wrong guess on a printed report card is
 * worse than a sentence rewritten to not need one.
 *
 * Every remark is capped at 60 words, trimmed at sentence boundaries.
 */

import { formatOrdinal } from "@/lib/format"

export const REMARK_WORD_LIMIT = 60

export interface RemarkContext {
  studentName: string
  /** Average score across subjects, 0-100. */
  average: number
  /** Partial trait maps are expected — unrated traits are simply skipped. */
  traitRatings?: Record<string, number | undefined> | null
  /** Highest / lowest scoring subject names, when known. */
  bestSubject?: string | null
  weakestSubject?: string | null
  /** Position in class and how many pupils were ranked. */
  position?: number | null
  classSize?: number | null
  /** The class teacher's remark — the head teacher avoids echoing it. */
  teacherRemark?: string | null
}

// ─── Name ──────────────────────────────────────────────────────────────────

/**
 * The name a teacher would actually call the child by.
 *
 * Names here are recorded surname-first ("Ahmed Riley"), so the second
 * token is the given name. Falls back to the only token when a single
 * name is on file.
 */
export function getAddressName(fullName: string | null | undefined): string {
  const parts = (fullName ?? "")
    .replace(/[,]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return "This pupil"
  return parts[1] ?? parts[0]
}

// ─── Seeded, non-random variation ──────────────────────────────────────────

function hash(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Deterministic chooser — same student and slot always yields the same line. */
function picker(seedKey: string) {
  return function choose(slot: string, options: string[]): string {
    if (options.length === 0) return ""
    return options[hash(`${seedKey}|${slot}`) % options.length]
  }
}

// ─── Bands ─────────────────────────────────────────────────────────────────

type Band = "distinction" | "credit" | "merit" | "pass" | "fair"

function bandOf(average: number): Band {
  if (average >= 80) return "distinction"
  if (average >= 70) return "credit"
  if (average >= 50) return "merit"
  if (average >= 40) return "pass"
  return "fair"
}

interface TraitReading {
  strongest: string | null
  weakest: string | null
  level: "high" | "mixed" | "low" | "unknown"
}

function readTraits(
  traitRatings: Record<string, number | undefined> | null | undefined
): TraitReading {
  const entries = Object.entries(traitRatings ?? {}).filter(
    (entry): entry is [string, number] =>
      typeof entry[1] === "number" && entry[1] > 0
  )
  if (entries.length === 0) return { strongest: null, weakest: null, level: "unknown" }

  const sorted = [...entries].sort((a, b) => b[1] - a[1])
  const mean = entries.reduce((sum, [, v]) => sum + v, 0) / entries.length
  const top = sorted[0]
  const bottom = sorted[sorted.length - 1]

  return {
    strongest: top[1] >= 4 ? top[0].toLowerCase() : null,
    weakest: bottom[1] <= 2 ? bottom[0].toLowerCase() : null,
    level: mean >= 4 ? "high" : mean >= 3 ? "mixed" : "low",
  }
}

// ─── Word limit ────────────────────────────────────────────────────────────

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

/**
 * Trims to `max` words by dropping whole trailing sentences, so the remark
 * always ends on a complete thought rather than a mid-clause ellipsis.
 */
function capWords(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim()
  if (wordCount(clean) <= max) return clean

  const sentences = clean.match(/[^.!?]+[.!?]+/g) ?? []
  const kept: string[] = []
  for (const sentence of sentences) {
    if (wordCount([...kept, sentence].join(" ")) > max) break
    kept.push(sentence.trim())
  }
  if (kept.length > 0) return kept.join(" ")

  // A single sentence longer than the limit — trim on a word boundary.
  return clean.split(/\s+/).slice(0, max).join(" ").replace(/[,;:—-]$/, "") + "."
}

interface Part {
  text: string | null
  /** 0 = never drop. Higher numbers are shed first when over budget. */
  priority: number
}

/**
 * Joins the parts in order, shedding the least important ones until the
 * remark fits the word limit.
 *
 * Trimming purely from the end would cut the closing sentence first — the
 * line that invites parents in or looks ahead to next term — which is the
 * last thing a report card should lose. Middle detail goes instead.
 */
function assemble(parts: Part[]): string {
  const present = parts.filter((p): p is { text: string; priority: number } => Boolean(p.text))

  const kept = [...present]
  const droppable = [...present]
    .filter((p) => p.priority > 0)
    .sort((a, b) => b.priority - a.priority)

  const total = () => wordCount(kept.map((p) => p.text).join(" "))

  for (const candidate of droppable) {
    if (total() <= REMARK_WORD_LIMIT) break
    kept.splice(kept.indexOf(candidate), 1)
  }

  // Still over budget on must-keep lines alone — fall back to sentence trim.
  return capWords(kept.map((p) => p.text).join(" "), REMARK_WORD_LIMIT)
}

// ─── Class teacher ─────────────────────────────────────────────────────────
// First person, classroom-level, subject-specific.

const TEACHER_OPENERS: Record<Band, string[]> = {
  distinction: [
    "{n} has been a genuine pleasure to teach this term.",
    "{n} set the standard in my class this term.",
    "It has been a rewarding term watching {n} work.",
  ],
  credit: [
    "{n} has worked with real intent this term.",
    "There is a steadiness to {n}'s work that I have come to count on.",
    "{n} came to this term ready to work, and it showed.",
  ],
  merit: [
    "{n} has found a good rhythm this term.",
    "{n} is building solid ground, and the effort behind it is genuine.",
    "There has been steady, honest work from {n} this term.",
  ],
  pass: [
    "This has been a demanding term for {n}, but the effort has not gone unnoticed.",
    "{n} kept going through a difficult term, and that counts for something.",
    "{n} made a fair attempt this term, though the marks sit below what I know is possible.",
  ],
  fair: [
    "This term asked a great deal of {n}, and the marks show the strain.",
    "I know there is more in {n} than this term's results suggest.",
    "{n} has ground to make up, and I would rather say so plainly.",
  ],
}

const TEACHER_BEST_SUBJECT = [
  "The work in {best} stood out.",
  "{best} is clearly where the confidence lies.",
  "{best} in particular showed real understanding.",
  "I saw {n} come alive in {best}.",
]

const TEACHER_WEAK_SUBJECT = [
  "{weak} is where I would like to see more time invested.",
  "A little more attention to {weak} would lift the whole picture.",
  "{weak} needs patience and regular practice rather than panic.",
]

// Trait names are lowercased for prose, so no line may open with {trait}.
const TEACHER_TRAIT_STRONG = [
  "The {trait} shown in class has been consistently impressive.",
  "I have been particularly struck by {n}'s {trait}.",
  "There is real strength in {n}'s {trait}, and the other children notice it.",
]

const TEACHER_TRAIT_WEAK = [
  "More {trait} would make a noticeable difference.",
  "I would like to see {trait} develop over the coming term.",
]

const TEACHER_CLOSERS: Record<Band, string[]> = {
  distinction: [
    "I am already looking forward to next term.",
    "Long may it continue.",
  ],
  credit: [
    "Next term should build on this nicely.",
    "There is more still to come, I am sure.",
  ],
  merit: [
    "With a little more push, the next report will read differently.",
    "I will be following the progress closely.",
  ],
  pass: [
    "I would like to sit down with {n} early next term and plan a way forward.",
    "A fresh start next term, with a clearer plan.",
  ],
  fair: [
    "I would welcome a conversation with home about how best to help.",
    "Next term needs a different approach, and I am ready to help build one.",
  ],
}

export function generateTeacherRemark(ctx: RemarkContext): string {
  const name = getAddressName(ctx.studentName)
  const band = bandOf(ctx.average)
  const traits = readTraits(ctx.traitRatings)
  const choose = picker(`teacher:${ctx.studentName}:${band}`)

  const fill = (line: string) =>
    line
      .replace(/\{n\}/g, name)
      .replace(/\{best\}/g, ctx.bestSubject ?? "")
      .replace(/\{weak\}/g, ctx.weakestSubject ?? "")
      .replace(/\{trait\}/g, traits.strongest ?? traits.weakest ?? "")

  const opener = fill(choose("opener", TEACHER_OPENERS[band]))

  // Praise the best subject when things are going well, otherwise steer
  // attention to the one that needs it.
  const strongSide = band === "distinction" || band === "credit" || band === "merit"
  let subjectLine: string | null = null
  if (strongSide && ctx.bestSubject) {
    subjectLine = fill(choose("best", TEACHER_BEST_SUBJECT))
  } else if (ctx.weakestSubject) {
    subjectLine = fill(choose("weak", TEACHER_WEAK_SUBJECT))
  }

  // A second subject nudge for strong pupils, so praise is not the whole story.
  const nudge =
    strongSide && ctx.bestSubject && ctx.weakestSubject && ctx.weakestSubject !== ctx.bestSubject
      ? fill(choose("nudge", TEACHER_WEAK_SUBJECT))
      : null

  let traitLine: string | null = null
  if (traits.strongest && (traits.level === "high" || traits.level === "mixed")) {
    traitLine = fill(choose("traitUp", TEACHER_TRAIT_STRONG))
  } else if (traits.weakest) {
    traitLine = fill(choose("traitDown", TEACHER_TRAIT_WEAK))
  }

  const closer = fill(choose("closer", TEACHER_CLOSERS[band]))

  return assemble([
    { text: opener, priority: 0 },
    { text: subjectLine, priority: 1 },
    { text: traitLine, priority: 3 },
    { text: nudge, priority: 2 },
    { text: closer, priority: 0 },
  ])
}

// ─── Head teacher ──────────────────────────────────────────────────────────
// Institutional "we", standing in the class, next steps with the family.
// Deliberately never names a subject — that is the class teacher's ground.

const HEAD_STANDING_TOP = [
  "{n} finishes the term first in a class of {size}, an achievement the school does not take lightly.",
  "{n} closes the term at the top of a class of {size}, and we are proud to record it.",
]

const HEAD_STANDING_NEAR_TOP = [
  "{n} places {ord} of {size} this term, firmly among the strongest in the class.",
  "A placing of {ord} in a class of {size} puts {n} in excellent company.",
]

const HEAD_STANDING_MID = [
  "{n} sits {ord} in a class of {size}, a respectable standing with clear room to climb.",
  "{n} comes {ord} of {size} — a sound position to build from.",
]

const HEAD_STANDING_LOW = [
  "{n} places {ord} of {size}, and we believe that position understates what is possible here.",
  "At {ord} of {size}, {n} has ground to recover, and we intend to help.",
]

const HEAD_ACADEMIC: Record<Band, string[]> = {
  distinction: [
    "An average of {avg}% reflects sustained discipline rather than a good fortnight.",
    "An average of {avg}% is the mark of a pupil who has taken the work seriously all term.",
  ],
  credit: [
    "An average of {avg}% is a creditable return on a term of steady application.",
    "An average of {avg}% shows dependable, consistent work.",
  ],
  merit: [
    "An average of {avg}% shows a pupil finding their footing.",
    "An average of {avg}% is fair, and the foundation for better is plainly there.",
  ],
  pass: [
    "An average of {avg}% leaves work to be done, and we would rather be direct about that.",
    "An average of {avg}% falls short of what we believe is within reach.",
  ],
  fair: [
    "An average of {avg}% sits below the standard we set, and we do not intend to leave it there.",
    "An average of {avg}% concerns us, and it will have our attention next term.",
  ],
}

const HEAD_CONDUCT: Record<TraitReading["level"], string[]> = {
  high: [
    "Reports on conduct about the school are equally pleasing.",
    "The character shown around the school has been just as commendable.",
  ],
  mixed: [
    "Conduct about the school has been satisfactory.",
    "Behaviour around the school gives us no cause for concern.",
  ],
  low: [
    "Conduct is an area we will be watching alongside the academic work.",
    "We would like to see conduct around the school improve in step with the studies.",
  ],
  unknown: [],
}

const HEAD_CLOSERS: Record<Band, string[]> = {
  distinction: [
    "We thank the family for the support behind this result.",
    "Our congratulations to {n} and to the home that made it possible.",
  ],
  credit: [
    "With continued support at home, the next step up is well within reach.",
    "We look forward to seeing this consolidated next term.",
  ],
  merit: [
    "We ask that reading and revision at home continue to be encouraged.",
    "A little more support at home should turn this into something stronger.",
  ],
  pass: [
    "We invite parents to speak with us early next term so we can plan together.",
    "We would value the family's partnership in lifting this next term.",
  ],
  fair: [
    "We would welcome a meeting with parents before the new term begins.",
    "We ask the family to come and see us so we can agree a way forward together.",
  ],
}

const HEAD_TEACHER_NOTE = [
  "The class teacher's account of the term matches our own reading of it.",
  "We have noted the class teacher's observations with interest.",
]

export function generateHeadTeacherRemark(ctx: RemarkContext): string {
  const name = getAddressName(ctx.studentName)
  const band = bandOf(ctx.average)
  const traits = readTraits(ctx.traitRatings)
  const choose = picker(`head:${ctx.studentName}:${band}`)

  const size = ctx.classSize ?? 0
  const position = ctx.position ?? null

  const fill = (line: string) =>
    line
      .replace(/\{n\}/g, name)
      .replace(/\{size\}/g, String(size))
      .replace(/\{ord\}/g, position ? formatOrdinal(position) : "")
      .replace(/\{avg\}/g, String(Math.round(ctx.average)))

  // Standing only makes sense with a real position in a real class.
  let standing: string | null = null
  if (position && size > 0) {
    const pool =
      position === 1 ? HEAD_STANDING_TOP
        : position <= 3 ? HEAD_STANDING_NEAR_TOP
        : position <= Math.ceil(size / 2) ? HEAD_STANDING_MID
        : HEAD_STANDING_LOW
    standing = fill(choose("standing", pool))
  }

  const academic = fill(choose("academic", HEAD_ACADEMIC[band]))
  const conduct =
    traits.level === "unknown" ? null : fill(choose("conduct", HEAD_CONDUCT[traits.level]))

  // Only acknowledge a teacher remark that actually says something, and only
  // when there is room left in the word budget for it to earn its place.
  const teacherNote =
    ctx.teacherRemark && ctx.teacherRemark.trim().length > 20 && !standing
      ? fill(choose("note", HEAD_TEACHER_NOTE))
      : null

  const closer = fill(choose("closer", HEAD_CLOSERS[band]))

  return assemble([
    { text: standing, priority: 1 },
    { text: academic, priority: 0 },
    { text: conduct, priority: 3 },
    { text: teacherNote, priority: 4 },
    { text: closer, priority: 0 },
  ])
}
