/**
 * Supabase (PostgREST) returns at most 1000 rows per request and silently
 * drops the rest — no error, just a short result. Any query that can grow
 * past that (scores across a whole school, report cards across many terms)
 * must page through with .range() or rows will quietly go missing.
 *
 * Usage — the builder MUST have a stable .order() so pages don't overlap:
 *
 *   const { data, error } = await fetchAllRows<Row>((from, to) =>
 *     supabase.from("student_scores").select("...").eq(...).order("id").range(from, to)
 *   )
 */
export const SUPABASE_PAGE_SIZE = 1000

type PageResult<T> = PromiseLike<{
  data: T[] | null
  error: { message: string } | null
}>

export async function fetchAllRows<T>(
  buildPage: (from: number, to: number) => PageResult<T>
): Promise<{ data: T[]; error: string | null }> {
  const rows: T[] = []
  for (let from = 0; ; from += SUPABASE_PAGE_SIZE) {
    const { data, error } = await buildPage(from, from + SUPABASE_PAGE_SIZE - 1)
    if (error) return { data: rows, error: error.message }
    const page = data ?? []
    rows.push(...page)
    if (page.length < SUPABASE_PAGE_SIZE) break
  }
  return { data: rows, error: null }
}
