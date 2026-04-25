"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export default function StudentLoginPage() {
  const router = useRouter()

  useEffect(() => {
    // Redirect to main login page with student role pre-selected
    router.push("/login?role=student")
  }, [router])

  return null
}
