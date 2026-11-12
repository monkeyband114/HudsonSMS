"use client"

import { useState, useEffect, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import {
  fetchPendingReportCards,
  fetchApprovedReportCards,
  attachSubjectScores,
  cardSessionId,
  type PendingReportCard,
} from "@/lib/supabase/resultApproval"
import { fetchAllRows } from "@/lib/supabase/paginate"
import { rankFromScoreRows } from "@/lib/ranking"
import ResultApprovalPanel from "@/components/admin/ResultApprovalPanel"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Skeleton } from "@/components/ui/skeleton"
import {
  ClipboardList,
  CheckCircle2,
  Clock,
  Search,
  ChevronRight,
  ArrowLeft,
  Archive,
  Calendar,
} from "lucide-react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface Session {
  id: string
  session_name: string
  term: string
  is_active: boolean
}

interface ScoreForRanking {
  student_id: string
  ca1: number | null
  ca2: number | null
  exam: number | null
}

export default function AdminResultsPage() {
  const [pending, setPending] = useState<PendingReportCard[]>([])
  const [approved, setApproved] = useState<PendingReportCard[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCard, setSelectedCard] = useState<PendingReportCard | null>(null)
  /** selectedCard with its subject scores loaded — what the panel renders. */
  const [detailCard, setDetailCard] = useState<PendingReportCard | null>(null)
  const [classSize, setClassSize] = useState(0)
  const [position, setPosition] = useState<number | null>(null)
  const [totalRanked, setTotalRanked] = useState<number | null>(null)
  const [search, setSearch] = useState("")
  const [tab, setTab] = useState("pending")
  const [allSessions, setAllSessions] = useState<Session[]>([])
  const [selectedSessionId, setSelectedSessionId] = useState<string>("all")
  const [viewMode, setViewMode] = useState<"current" | "archive">("current")

  const loadData = useCallback(async () => {
    setLoading(true)
    const supabase = createClient()
    
    // Fetch all sessions
    const { data: sessions } = await supabase
      .from("academic_sessions")
      .select("*")
      .order("created_at", { ascending: false })
    
    if (sessions) {
      setAllSessions(sessions)
    }
    
    const [p, a] = await Promise.all([fetchPendingReportCards(), fetchApprovedReportCards()])
    setPending(p)
    setApproved(a)
    setLoading(false)
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  // When a card is opened, load its subject scores, class size and class
  // ranking — all scoped to that card's own class and term, so a past-term
  // card shows past-term results even after a new session is made active.
  useEffect(() => {
    setDetailCard(null)
    if (!selectedCard) return
    let cancelled = false
    const supabase = createClient()
    const card = selectedCard
    const sessionId = cardSessionId(card)

    // Try new table first, fall back to old table
    const fetchClassSize = async (): Promise<number> => {
      const { count: newCount } = await supabase
        .from("student_enrollments_v2")
        .select("id", { count: "exact", head: true })
        .eq("class_id", card.class_id)
        .eq("session_id", sessionId)
      if (newCount && newCount > 0) return newCount

      const { count: oldCount } = await supabase
        .from("student_enrollments")
        .select("id", { count: "exact", head: true })
        .eq("class_id", card.class_id)
        .eq("academic_session_id", sessionId)
        .eq("status", "active")
      return oldCount ?? 0
    }

    // Rank the whole class the same way the teacher editor does, so the
    // position shown on the report card matches theirs exactly.
    const fetchRanking = async () => {
      const { data: classScores } = await fetchAllRows<ScoreForRanking>((from, to) =>
        supabase
          .from("student_scores")
          .select("student_id, ca1, ca2, exam")
          .eq("class_id", card.class_id)
          .eq("academic_session_id", sessionId)
          .order("id")
          .range(from, to)
      )
      return rankFromScoreRows(classScores)
    }

    Promise.all([attachSubjectScores([card]), fetchClassSize(), fetchRanking()]).then(
      ([[enriched], size, ranking]) => {
        if (cancelled) return
        setClassSize(size)
        setPosition(ranking.positions[card.student_id] ?? null)
        setTotalRanked(ranking.totalRanked || null)
        setDetailCard(enriched)
      }
    )

    return () => {
      cancelled = true
    }
  }, [selectedCard])

  const handleApproved = (cardId: string) => {
    setPending((prev) => prev.filter((c) => c.id !== cardId))
    setSelectedCard(null)
    loadData()
  }

  const handleRejected = (cardId: string) => {
    setPending((prev) => prev.filter((c) => c.id !== cardId))
    setSelectedCard(null)
  }

  // Get current active session
  const activeSession = allSessions.find(s => s.is_active)
  const archivedSessions = allSessions.filter(s => !s.is_active)

  const filterCards = (cards: PendingReportCard[]) =>
    cards.filter((c) => {
      const name = (c.student?.full_name ?? "").toLowerCase()
      const sid = (c.student?.student_id ?? c.student?.admission_number ?? "").toLowerCase()
      const cls = (c.class?.class_name ?? "").toLowerCase()
      const q = search.toLowerCase()
      const matchesSearch = !q || name.includes(q) || sid.includes(q) || cls.includes(q)
      
      // Filter by session based on view mode
      const sessionId = cardSessionId(c)
      let matchesSession = true

      if (viewMode === "current" && activeSession) {
        matchesSession = sessionId === activeSession.id
      } else if (viewMode === "archive") {
        if (selectedSessionId === "all") {
          matchesSession = !activeSession || sessionId !== activeSession.id
        } else {
          matchesSession = sessionId === selectedSessionId
        }
      }
      
      return matchesSearch && matchesSession
    })

  const displayCards = filterCards(tab === "pending" ? pending : approved)

  if (selectedCard) {
    return (
      <div className="space-y-5 p-6">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5"
            onClick={() => setSelectedCard(null)}
          >
            <ArrowLeft className="h-4 w-4" />
            Back to list
          </Button>
          <span className="text-sm text-muted-foreground">/</span>
          <span className="text-sm font-medium">{selectedCard.student?.full_name}</span>
        </div>
        {detailCard ? (
          <ResultApprovalPanel
            key={detailCard.id}
            card={detailCard}
            classSize={classSize}
            position={position}
            totalRanked={totalRanked}
            onApproved={handleApproved}
            onRejected={handleRejected}
          />
        ) : (
          <div className="space-y-3">
            <Skeleton className="h-10 w-64 rounded-md" />
            <Skeleton className="h-120 w-full rounded-xl" />
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-foreground">Result Approval</h1>
        <p className="text-sm text-muted-foreground">
          Review, add head teacher remarks, and approve student report cards submitted by class teachers.
        </p>
      </div>

      {/* Session Mode Toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg bg-muted/30 p-3">
        <div className="flex items-center gap-2">
          <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as "current" | "archive")}>
            <TabsList>
              <TabsTrigger value="current" className="gap-2">
                <Calendar className="h-3.5 w-3.5" />
                Current Term
              </TabsTrigger>
              <TabsTrigger value="archive" className="gap-2">
                <Archive className="h-3.5 w-3.5" />
                Past Terms
                {archivedSessions.length > 0 && (
                  <Badge variant="secondary" className="ml-1 text-xs px-1.5 py-0">
                    {archivedSessions.length}
                  </Badge>
                )}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {viewMode === "archive" && archivedSessions.length > 0 && (
          <Select
            value={selectedSessionId}
            onValueChange={setSelectedSessionId}
          >
            <SelectTrigger className="w-full sm:w-64">
              <SelectValue placeholder="Filter by session" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Past Terms</SelectItem>
              {archivedSessions.map((session) => (
                <SelectItem key={session.id} value={session.id}>
                  {session.session_name} - {session.term} Term
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {viewMode === "current" && activeSession && (
          <Badge variant="outline" className="text-primary border-primary/30">
            {activeSession.session_name} - {activeSession.term} Term
          </Badge>
        )}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-amber-50 dark:bg-amber-950/20 p-4">
          <Clock className="h-8 w-8 text-amber-500 shrink-0" />
          <div>
            <p className="text-xs text-muted-foreground">Awaiting Review {viewMode === "archive" && "(Filtered)"}</p>
            <p className="text-2xl font-bold text-foreground">{filterCards(pending).length}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-green-50 dark:bg-green-950/20 p-4">
          <CheckCircle2 className="h-8 w-8 text-green-600 shrink-0" />
          <div>
            <p className="text-xs text-muted-foreground">Approved {viewMode === "archive" && "(Filtered)"}</p>
            <p className="text-2xl font-bold text-foreground">{filterCards(approved).length}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-muted/50 p-4 col-span-2 sm:col-span-1">
          <ClipboardList className="h-8 w-8 text-primary/70 shrink-0" />
          <div>
            <p className="text-xs text-muted-foreground">Total {viewMode === "archive" && "(Filtered)"}</p>
            <p className="text-2xl font-bold text-foreground">{filterCards(pending).length + filterCards(approved).length}</p>
          </div>
        </div>
      </div>

      {/* Tabs + search */}
      <Tabs value={tab} onValueChange={setTab}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            <TabsTrigger value="pending" className="gap-2">
              <Clock className="h-3.5 w-3.5" />
              Pending
              {pending.length > 0 && (
                <Badge className="ml-1 bg-amber-100 text-amber-700 hover:bg-amber-100 text-xs px-1.5 py-0">
                  {pending.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="approved" className="gap-2">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approved
            </TabsTrigger>
          </TabsList>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search student, class…"
              className="pl-9 text-sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {["pending", "approved"].map((t) => (
          <TabsContent key={t} value={t} className="mt-4">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-20 w-full rounded-xl" />
                ))}
              </div>
            ) : displayCards.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border py-16 text-center">
                <ClipboardList className="h-10 w-10 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">
                  {t === "pending"
                    ? "No report cards awaiting approval."
                    : "No approved report cards yet."}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {displayCards.map((card) => (
                  <Card
                    key={card.id}
                    className="cursor-pointer border-border/60 transition-shadow hover:shadow-md"
                    onClick={() => setSelectedCard(card)}
                  >
                    <CardContent className="flex items-center justify-between p-4">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-semibold text-sm text-foreground">
                          {card.student?.full_name ?? "Unknown Student"}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {card.class?.class_name} &nbsp;·&nbsp; {card.session?.session_name || "—"} ({card.term} Term)
                        </span>
                        <span className="text-xs text-muted-foreground font-mono">
                          ID: {card.student?.student_id ?? card.student?.admission_number ?? "—"}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          {card.average_score != null && (
                            <p className="text-base font-bold text-foreground">
                              {Number(card.average_score).toFixed(1)}%
                            </p>
                          )}
                          <Badge
                            className={
                              t === "approved"
                                ? "bg-green-100 text-green-700 hover:bg-green-100 text-xs"
                                : "bg-amber-100 text-amber-700 hover:bg-amber-100 text-xs"
                            }
                          >
                            {t === "approved" ? "Approved" : "Pending Review"}
                          </Badge>
                        </div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}
