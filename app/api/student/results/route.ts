import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { rankFromScoreRows } from "@/lib/ranking"

export async function GET() {
  try {
    // 1. Get the logged-in student's id from the session
    const cookieStore = await cookies()
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

    const authClient = createServerClient(supabaseUrl, anonKey, {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll() {},
      },
    })
    const { data: { user } } = await authClient.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // 2. Use service role to bypass RLS for all queries
    const supabase = createClient(supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const studentId = user.id

    // 3. Check fee_status
    const { data: profile } = await supabase
      .from("users")
      .select("fee_status")
      .eq("id", studentId)
      .single()

    if (!profile || profile.fee_status !== "paid") {
      return NextResponse.json({ access: "unpaid", results: [] })
    }

    // 4. Fetch approved report cards (no broken joins — fetch IDs then join separately)
    const { data: cards, error: cardsError } = await supabase
      .from("primary_report_cards")
      .select(`
        id,
        term,
        attendance_present,
        attendance_total,
        head_teacher_remark,
        class_teacher_remark,
        trait_ratings,
        class_traits,
        snapshot,
        next_term_begins,
        fees,
        status,
        is_approved,
        class_id,
        academic_session_id,
        created_at
      `)
      .eq("student_id", studentId)
      .eq("status", "approved")
      .order("created_at", { ascending: false })

    if (cardsError) {
      return NextResponse.json({ error: cardsError.message }, { status: 500 })
    }

    if (!cards || cards.length === 0) {
      return NextResponse.json({ access: "not_approved", results: [] })
    }

    // 5. Fetch class names and session names for all card IDs
    const classIds = [...new Set(cards.map((c) => c.class_id).filter(Boolean))]
    const sessionIds = [...new Set(cards.map((c) => c.academic_session_id).filter(Boolean))]

    const [{ data: classRows }, { data: sessionRows }] = await Promise.all([
      supabase.from("classes").select("id, class_name").in("id", classIds),
      supabase.from("academic_sessions").select("id, session_name, term").in("id", sessionIds),
    ])

    const classMap: Record<string, string> = {}
    for (const c of classRows ?? []) classMap[c.id] = c.class_name

    const sessionMap: Record<string, { session_name: string; term: string }> = {}
    for (const s of sessionRows ?? []) sessionMap[s.id] = s

    // 6. Build results — query student_scores directly (snapshot doesn't store scores)
    const results = await Promise.all(
      cards.map(async (card) => {
        const className = classMap[card.class_id] ?? "—"
        const session = sessionMap[card.academic_session_id]
        const sessionName = session?.session_name ?? "—"
        const term = card.term ?? session?.term ?? "—"

        // Fetch all subjects for this class so we always have a full list
        const { data: classSubjectRows } = await supabase
          .from("class_subjects")
          .select("subject_id")
          .eq("class_id", card.class_id)

        const allSubjectIds = (classSubjectRows ?? []).map((r: any) => r.subject_id).filter(Boolean)

        // Fetch scores for this student in this term (no is_approved filter — show all entered scores)
        const { data: scores } = await supabase
          .from("student_scores")
          .select("ca1, ca2, exam, subject_id, term")
          .eq("student_id", studentId)
          .eq("class_id", card.class_id)
          .eq("academic_session_id", card.academic_session_id)

        // Fetch every student's scores for this class + session so we can rank.
        // Filtered to class subjects (when known) and computed the same way the
        // teacher editor does, so the position shown here matches theirs.
        let classScoresQuery = supabase
          .from("student_scores")
          .select("student_id, ca1, ca2, exam")
          .eq("class_id", card.class_id)
          .eq("academic_session_id", card.academic_session_id)
        if (allSubjectIds.length > 0) {
          classScoresQuery = classScoresQuery.in("subject_id", allSubjectIds)
        }
        const { data: classScores } = await classScoresQuery
        const ranking = rankFromScoreRows(classScores ?? [])
        const position = ranking.positions[studentId] ?? null
        const totalRanked = ranking.totalRanked || null

        // Build subject name map for all subjects in the class
        const subjectIds = allSubjectIds.length > 0 ? allSubjectIds : (scores ?? []).map((s: any) => s.subject_id).filter(Boolean)
        const { data: subjectRows } = subjectIds.length > 0
          ? await supabase.from("subjects").select("id, subject_name").in("id", subjectIds)
          : { data: [] }

        const subjectMap: Record<string, string> = {}
        for (const sub of subjectRows ?? []) subjectMap[sub.id] = sub.subject_name

        // Match scores to this card's term (case-insensitive, trim)
        const normalise = (s: string) => s?.trim().toLowerCase()
        const cardTerm = normalise(term)

        // Build a map of subject_id -> score row for this term
        const scoreBySubject: Record<string, any> = {}
        for (const s of scores ?? []) {
          // Match term loosely: if terms match OR card has only one term's scores, use them
          const scoreTerm = normalise(s.term ?? "")
          if (scoreTerm === cardTerm || cardTerm === "—") {
            scoreBySubject[s.subject_id] = s
          }
        }

        // If no term-matched scores, fall back to all scores (handles term name mismatches)
        const hasTermMatches = Object.keys(scoreBySubject).length > 0
        if (!hasTermMatches) {
          for (const s of scores ?? []) {
            scoreBySubject[s.subject_id] = s
          }
        }

        // Build score rows for every subject in the class
        const scoreRows = subjectIds.map((subjectId: string) => {
          const s = scoreBySubject[subjectId]
          const ca1 = s?.ca1 != null ? Number(s.ca1) : null
          const ca2 = s?.ca2 != null ? Number(s.ca2) : null
          const exam = s?.exam != null ? Number(s.exam) : null
          const total = ca1 !== null && ca2 !== null && exam !== null
            ? ca1 + ca2 + exam
            : null
          return {
            subject_name: subjectMap[subjectId] ?? "Unknown",
            ca1, ca2, exam, total,
            grade: gradeLabel(total),
            remark: remarkLabel(total),
          }
        }).filter((r: any) => r.subject_name !== "Unknown")

        return {
          reportCardId: card.id,
          className,
          sessionName,
          term,
          position,
          totalRanked,
          totalStudents: null,
          attendance: card.attendance_present ?? null,
          attendanceTotal: card.attendance_total ?? null,
          headTeacherRemark: card.head_teacher_remark ?? null,
          teacherRemark: card.class_teacher_remark ?? null,
          traitRatings: card.trait_ratings ?? null,
          classTraits: card.class_traits ?? null,
          nextTermBegins: card.next_term_begins ?? null,
          fees: card.fees ?? null,
          scores: scoreRows,
        }
      })
    )

    return NextResponse.json({ access: "ok", results })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

function gradeLabel(total: number | null): string {
  if (total === null) return "—"
  if (total >= 80) return "Distinction"
  if (total >= 70) return "Credit"
  if (total >= 50) return "Merit"
  if (total >= 40) return "Pass"
  return "Fair"
}

function remarkLabel(total: number | null): string {
  if (total === null) return "—"
  if (total >= 80) return "A"
  if (total >= 70) return "B"
  if (total >= 50) return "C"
  if (total >= 40) return "D"
  return "F"
}
