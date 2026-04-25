import { createClient } from "@/lib/supabase/client"

export type FeeStatus = "paid" | "unpaid"

/**
 * Update the fee_status for a single student.
 * Routes through the server-side API route which uses the service role key
 * to bypass RLS — the browser anon client cannot update other users' rows.
 */
export async function updateFeeStatus(
  studentId: string,
  status: FeeStatus
): Promise<{ error: string | null }> {
  try {
    const res = await fetch("/api/admin/students", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId, fee_status: status }),
    })
    const data = await res.json()
    if (!res.ok) {
      return { error: data.error ?? "Failed to update fee status" }
    }
    return { error: null }
  } catch (err: any) {
    return { error: err?.message ?? "Network error" }
  }
}

/**
 * Fetch the fee_status for a single student.
 */
export async function getFeeStatus(
  studentId: string
): Promise<{ status: FeeStatus | null; error: string | null }> {
  const supabase = createClient()

  const { data, error } = await supabase
    .from("users")
    .select("fee_status")
    .eq("id", studentId)
    .single()

  if (error) {
    return { status: null, error: error.message }
  }
  return { status: (data?.fee_status as FeeStatus) ?? "unpaid", error: null }
}
