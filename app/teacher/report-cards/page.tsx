"use client";

import { useState, useEffect, useCallback, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { fetchAllRows } from "@/lib/supabase/paginate";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  ScrollText,
  Users,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  CalendarDays,
  Info,
  Archive,
  Calendar,
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// KG/Nursery classes use Template A — no results required before report card entry
const TEMPLATE_A_CLASSES = [
  "pre kindergarten",
  "pre-kindergarten",
  "pre kg",
  "pre-kg",
  "kindergarten 1a",
  "kindergarten 1b",
  "kg 1a",
  "kg 1b",
];

function isKGClass(className: string): boolean {
  return TEMPLATE_A_CLASSES.includes(className.trim().toLowerCase());
}

interface ClassSummary {
  classId: string;
  className: string;
  sessionId: string;
  sessionName: string;
  term: string;
  totalStudents: number;
  totalSubjects: number;
  studentsComplete: number;
  isReady: boolean;
  missingCount: number;
  isKG: boolean;
}

interface Session {
  id: string;
  session_name: string;
  term: string;
  is_active: boolean;
}

interface ClassAssignmentRow {
  class_id: string;
  classes: { id: string; class_name: string } | null;
}

interface ScoreRow {
  student_id: string;
  subject_id: string;
  ca1: number | null;
  ca2: number | null;
  exam: number | null;
}

export default function TeacherReportCardsPage() {
  // useSearchParams needs a Suspense boundary on a statically rendered page
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      }>
      <ReportCardsOverview />
    </Suspense>
  );
}

function ReportCardsOverview() {
  // ?session=<id> is set when coming back from a class, so a past term stays selected
  const requestedSessionId = useSearchParams().get("session");

  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState<ClassSummary[]>([]);
  const [allSessions, setAllSessions] = useState<Session[]>([]);
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [viewMode, setViewMode] = useState<"current" | "archive">("current");
  const latestRequest = useRef(0);

  // Load the term list, then select the requested term (or the active one).
  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from("academic_sessions")
        .select("*")
        .order("created_at", { ascending: false });
      const sessions = (data ?? []) as Session[];
      setAllSessions(sessions);

      const initial =
        sessions.find((s) => s.id === requestedSessionId) ??
        sessions.find((s) => s.is_active) ??
        sessions[0];
      if (!initial) {
        setLoading(false);
        return;
      }
      setViewMode(initial.is_active ? "current" : "archive");
      setSelectedSession(initial);
    })();
  }, [requestedSessionId]);

  const fetchClasses = useCallback(async (session: Session) => {
    // Ignore results from an older request if the teacher switched terms meanwhile
    const requestId = ++latestRequest.current;
    const isStale = () => requestId !== latestRequest.current;
    setLoading(true);
    const supabase = createClient();

    const finish = (summaries: ClassSummary[]) => {
      if (isStale()) return;
      setClasses(summaries);
      setLoading(false);
    };

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return finish([]);

    const { data: assignmentData } = await supabase
      .from("teacher_class_assignments")
      .select("class_id, classes(id, class_name)")
      .eq("teacher_id", user.id);
    const classAssignments = (assignmentData ?? []) as ClassAssignmentRow[];

    if (classAssignments.length === 0) return finish([]);

    const summaries: ClassSummary[] = [];

    for (const assignment of classAssignments) {
      if (isStale()) return;
      const classData = assignment.classes;
      if (!classData) continue;

      const classId = classData.id;
      const className = classData.class_name;
      const kg = isKGClass(className);

      // Try new table first, fall back to old table for archived sessions
      let enrollments: { student_id: string }[] | null = null;

      const { data: newEnrollments } = await supabase
        .from("student_enrollments_v2")
        .select("student_id")
        .eq("class_id", classId)
        .eq("session_id", session.id);

      if (newEnrollments && newEnrollments.length > 0) {
        enrollments = newEnrollments;
      } else {
        // Fall back to old enrollment table for archived sessions
        const { data: oldEnrollments } = await supabase
          .from("student_enrollments")
          .select("student_id")
          .eq("class_id", classId)
          .eq("academic_session_id", session.id)
          .eq("status", "active");

        enrollments = oldEnrollments;
      }

      const totalStudents = enrollments?.length ?? 0;
      if (totalStudents === 0) continue;

      const studentIds = enrollments!.map((e) => e.student_id);

      const { data: classSubjectData } = await supabase
        .from("class_subjects")
        .select("subject_id")
        .eq("class_id", classId);
      const classSubjects = (classSubjectData ?? []) as { subject_id: string }[];

      const totalSubjects = classSubjects.length;
      const subjectIds = classSubjects.map((s) => s.subject_id);

      let studentsComplete = 0;
      if (!kg && totalSubjects > 0) {
        const { data: scores } = await fetchAllRows<ScoreRow>((from, to) =>
          supabase
            .from("student_scores")
            .select("student_id, subject_id, ca1, ca2, exam")
            .eq("class_id", classId)
            .eq("academic_session_id", session.id)
            .in("student_id", studentIds)
            .in("subject_id", subjectIds)
            .order("id")
            .range(from, to),
        );

        for (const studentId of studentIds) {
          const studentScores = scores.filter(
            (s) => s.student_id === studentId,
          );
          const allDone = subjectIds.every((subjectId) => {
            const score = studentScores.find((s) => s.subject_id === subjectId);
            return (
              score &&
              score.ca1 !== null &&
              score.ca2 !== null &&
              score.exam !== null
            );
          });
          if (allDone) studentsComplete++;
        }
      } else {
        // KG classes bypass the results gate lalal
        studentsComplete = totalStudents;
      }

      summaries.push({
        classId,
        className,
        sessionId: session.id,
        sessionName: session.session_name,
        term: session.term,
        totalStudents,
        totalSubjects,
        studentsComplete,
        isReady: kg ? true : studentsComplete === totalStudents,
        missingCount: totalStudents - studentsComplete,
        isKG: kg,
      });
    }

    summaries.sort((a, b) => Number(b.isReady) - Number(a.isReady));
    finish(summaries);
  }, []);

  useEffect(() => {
    if (selectedSession) fetchClasses(selectedSession);
  }, [selectedSession, fetchClasses]);

  const activeSession = allSessions.find((s) => s.is_active);
  const archivedSessions = allSessions.filter((s) => !s.is_active);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Report Cards</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Select a class to fill in or generate report cards
          {selectedSession && (
            <span className="ml-2 text-primary">
              ({selectedSession.session_name} - {selectedSession.term} Term)
              {viewMode === "archive" && (
                <Badge
                  variant="outline"
                  className="ml-2 text-amber-600 border-amber-300">
                  Archive
                </Badge>
              )}
            </span>
          )}
        </p>
      </div>

      {/* Session Mode Toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg bg-muted/30 p-3">
        <Tabs
          value={viewMode}
          onValueChange={(v) => {
            setViewMode(v as "current" | "archive");
            if (v === "current" && activeSession) {
              setSelectedSession(activeSession);
            } else if (v === "archive" && archivedSessions.length > 0) {
              setSelectedSession(archivedSessions[0]);
            }
          }}>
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

        {viewMode === "archive" && archivedSessions.length > 0 && (
          <Select
            value={selectedSession?.id || ""}
            onValueChange={(value) => {
              const session = allSessions.find((s) => s.id === value);
              setSelectedSession(session || null);
            }}>
            <SelectTrigger className="w-full sm:w-64">
              <SelectValue placeholder="Select a past term" />
            </SelectTrigger>
            <SelectContent>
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

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : classes.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <ScrollText className="h-12 w-12 text-muted-foreground/40 mb-4" />
            <h3 className="font-semibold text-foreground">No classes found</h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-xs">
              {selectedSession
                ? `None of your assigned classes have students enrolled for ${selectedSession.session_name} - ${selectedSession.term} Term.`
                : "No academic session has been set up yet."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Card className="bg-muted/40">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <ScrollText className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total Classes</p>
                  <p className="text-xl font-bold text-foreground">
                    {classes.length}
                  </p>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-muted/40">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-green-100">
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Ready</p>
                  <p className="text-xl font-bold text-foreground">
                    {classes.filter((c) => c.isReady).length}
                  </p>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-muted/40 col-span-2 sm:col-span-1">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2 rounded-lg bg-amber-100">
                  <AlertCircle className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Incomplete</p>
                  <p className="text-xl font-bold text-foreground">
                    {classes.filter((c) => !c.isReady).length}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {classes.map((cls) => (
              <ClassCard key={cls.classId} cls={cls} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ClassCard({ cls }: { cls: ClassSummary }) {
  const router = useRouter();
  const completionPct =
    cls.totalStudents > 0
      ? Math.round((cls.studentsComplete / cls.totalStudents) * 100)
      : 0;

  return (
    <Card className="border-border hover:border-primary/40 transition-colors">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="text-base truncate">
              {cls.className}
            </CardTitle>
            <CardDescription className="flex items-center gap-1.5 mt-1">
              <CalendarDays className="h-3.5 w-3.5" />
              {cls.sessionName} &mdash; {cls.term}
            </CardDescription>
          </div>
          {cls.isKG ? (
            <Badge className="shrink-0 bg-purple-100 text-purple-800 border border-purple-300 hover:bg-purple-100">
              KG / Nursery
            </Badge>
          ) : cls.isReady ? (
            <Badge className="shrink-0 bg-green-100 text-green-800 border border-green-200 hover:bg-green-100">
              <CheckCircle2 className="h-3 w-3 mr-1" />
              Ready
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="shrink-0 border-amber-300 text-amber-700 bg-amber-50">
              <AlertCircle className="h-3 w-3 mr-1" />
              Incomplete
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex items-center gap-4 text-sm">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <Users className="h-4 w-4" />
            {cls.totalStudents} student{cls.totalStudents !== 1 ? "s" : ""}
          </span>
          {!cls.isKG && (
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <BookOpen className="h-4 w-4" />
              {cls.totalSubjects} subject{cls.totalSubjects !== 1 ? "s" : ""}
            </span>
          )}
        </div>

        {!cls.isKG && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Results entered</span>
              <span className="font-medium text-foreground">
                {cls.studentsComplete}/{cls.totalStudents} students complete
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
              <div
                className={`h-2 rounded-full transition-all ${
                  cls.isReady ? "bg-green-500" : "bg-amber-400"
                }`}
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>
        )}

        {cls.isKG && (
          <div className="flex items-start gap-2 rounded-md bg-purple-50 border border-purple-200 px-3 py-2">
            <Info className="h-4 w-4 text-purple-600 shrink-0 mt-0.5" />
            <p className="text-xs text-purple-800">
              Behavioral assessment report — no subject results required.
            </p>
          </div>
        )}

        <Button
          size="sm"
          className="w-full gap-2"
          variant={cls.isReady || cls.isKG ? "default" : "outline"}
          onClick={() =>
            router.push(
              `/teacher/report-cards/${cls.classId}?session=${cls.sessionId}`,
            )
          }>
          {cls.isKG
            ? "Fill Report Cards"
            : cls.isReady
              ? "Generate Report Cards"
              : "View Report Cards"}
          <ChevronRight className="h-4 w-4" />
        </Button>

        {!cls.isKG && !cls.isReady && (
          <div className="flex items-start gap-2 rounded-md bg-amber-50 border border-amber-200 px-3 py-2">
            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-800">
              <span className="font-semibold">{cls.missingCount}</span> student
              {cls.missingCount !== 1 ? "s" : ""} still missing results.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
