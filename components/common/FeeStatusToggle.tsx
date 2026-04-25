"use client"

import { useState } from "react"
import { updateFeeStatus, type FeeStatus } from "@/lib/supabase/fees"
import { Loader2 } from "lucide-react"

interface FeeStatusToggleProps {
  studentId: string
  initialStatus: FeeStatus
  onStatusChange?: (newStatus: FeeStatus) => void
}

export default function FeeStatusToggle({
  studentId,
  initialStatus,
  onStatusChange,
}: FeeStatusToggleProps) {
  const [status, setStatus] = useState<FeeStatus>(initialStatus ?? "unpaid")
  const [loading, setLoading] = useState(false)

  const toggle = async () => {
    const next: FeeStatus = status === "paid" ? "unpaid" : "paid"
    setLoading(true)
    const { error } = await updateFeeStatus(studentId, next)
    if (!error) {
      setStatus(next)
      onStatusChange?.(next)
    }
    setLoading(false)
  }

  const isPaid = status === "paid"

  return (
    <button
      onClick={toggle}
      disabled={loading}
      title={`Fee status: ${isPaid ? "Paid" : "Unpaid"} — click to toggle`}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${
        isPaid
          ? "bg-green-50 text-green-700 border-green-200 hover:bg-green-100 focus-visible:ring-green-500"
          : "bg-red-50 text-red-700 border-red-200 hover:bg-red-100 focus-visible:ring-red-500"
      }`}
    >
      {loading ? (
        <Loader2 className="h-3 w-3 animate-spin" />
      ) : (
        <span
          className={`h-2 w-2 rounded-full ${isPaid ? "bg-green-500" : "bg-red-500"}`}
        />
      )}
      {isPaid ? "Paid" : "Unpaid"}
    </button>
  )
}
