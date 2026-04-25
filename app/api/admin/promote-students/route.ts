import { NextResponse } from "next/server"
import { promoteStudentsToNewSession } from "@/lib/supabase/enrollment"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: Request) {
  try {
    const { previousSessionId, newSessionId } = await request.json()

    if (!previousSessionId || !newSessionId) {
      return NextResponse.json(
        { error: "previousSessionId and newSessionId are required" },
        { status: 400 }
      )
    }

    // Verify that both sessions exist
    const supabase = await createClient()
    const { data: sessions, error: sessionError } = await supabase
      .from("academic_sessions")
      .select("id")
      .in("id", [previousSessionId, newSessionId])

    if (sessionError || !sessions || sessions.length !== 2) {
      return NextResponse.json(
        { error: "One or both sessions not found" },
        { status: 404 }
      )
    }

    // Promote students
    const result = await promoteStudentsToNewSession(previousSessionId, newSessionId)

    return NextResponse.json(result)
  } catch (error: any) {
    console.error("[v0] Error promoting students:", error)
    return NextResponse.json(
      { error: error.message || "Failed to promote students" },
      { status: 500 }
    )
  }
}
