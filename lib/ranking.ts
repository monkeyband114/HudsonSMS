/**
 * Class ranking
 * -------------
 * Pure, dependency-free ranking used by every view that shows a Template B
 * report card: the teacher editor, the admin approval panel and the student
 * results page. Keeping it here (no Supabase import) means the server-side
 * API route can use it too, so all three views compute position identically.
 */

export interface RankableStudent {
  studentId: string
  /** One entry per subject; total is null until CA1, CA2 and Exam are all in. */
  scores: { total: number | null }[]
}

export interface ClassRanking {
  /** studentId → position (1 = highest average). Only students with scores appear. */
  positions: Record<string, number>
  /** studentId → average across subjects that have a complete score. */
  averages: Record<string, number>
  /** How many students were ranked (i.e. had at least one complete subject). */
  totalRanked: number
}

/**
 * Ranks a class by average score. Highest average = 1st position.
 * Students who tie share the same position (1, 2, 2, 4 — competition ranking).
 * Students with no complete subject are left out of `positions`.
 */
export function computeClassPositions(students: RankableStudent[]): ClassRanking {
  const rows = students.map((s) => {
    const filled = s.scores.filter((x) => x.total !== null)
    const average = filled.length > 0
      ? Math.round((filled.reduce((sum, x) => sum + (x.total ?? 0), 0) / filled.length) * 100) / 100
      : null
    return { studentId: s.studentId, average }
  })

  const averages: Record<string, number> = {}
  for (const r of rows) {
    if (r.average !== null) averages[r.studentId] = r.average
  }

  const ranked = rows
    .filter((r): r is { studentId: string; average: number } => r.average !== null)
    .sort((a, b) => b.average - a.average)

  const positions: Record<string, number> = {}
  ranked.forEach((r, i) => {
    positions[r.studentId] =
      i > 0 && r.average === ranked[i - 1].average
        ? positions[ranked[i - 1].studentId]
        : i + 1
  })

  return { positions, averages, totalRanked: ranked.length }
}

/**
 * Builds the RankableStudent list from raw student_scores rows, then ranks.
 *
 * A "subject" here is one score row; its total counts only when CA1, CA2 and
 * Exam are all present — matching the teacher editor exactly, so positions
 * agree across every view. Filter the rows to a single class + session before
 * passing them in.
 */
export function rankFromScoreRows(
  rows: Array<{
    student_id: string
    ca1: number | string | null
    ca2: number | string | null
    exam: number | string | null
  }>
): ClassRanking {
  const byStudent = new Map<string, { total: number | null }[]>()

  for (const row of rows) {
    const ca1 = row.ca1 != null ? Number(row.ca1) : null
    const ca2 = row.ca2 != null ? Number(row.ca2) : null
    const exam = row.exam != null ? Number(row.exam) : null
    const total = ca1 !== null && ca2 !== null && exam !== null ? ca1 + ca2 + exam : null

    const list = byStudent.get(row.student_id) ?? []
    list.push({ total })
    byStudent.set(row.student_id, list)
  }

  const students: RankableStudent[] = [...byStudent.entries()].map(
    ([studentId, scores]) => ({ studentId, scores })
  )

  return computeClassPositions(students)
}
