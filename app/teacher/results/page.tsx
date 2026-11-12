"use client"

import { useState, useEffect, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { 
  Loader2,
  Search,
  Users,
  GraduationCap,
  ChevronRight,
  BookOpen,
  Save,
  AlertCircle,
  CheckCircle2,
  FileText,
  Archive,
  Calendar
} from "lucide-react"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { getMarkScheme } from "@/lib/gradingScheme"

interface ClassData {
  id: string
  class_name: string
  description: string | null
}

interface SubjectData {
  id: string
  subject_name: string
  subject_code: string | null
}

interface Student {
  id: string
  full_name: string
  email: string
  admission_number: string | null
  account_status: string
}

interface Enrollment {
  id: string
  student_id: string
  class_id: string
  session_id: string
  students: Student
}

interface Session {
  id: string
  session_name: string
  term: string
  is_active: boolean
}

interface ScoreRecord {
  student_id: string
  ca1: number | null
  ca2: number | null
  exam: number | null
}

interface ScoreError {
  ca1?: string
  ca2?: string
  exam?: string
}

export default function TeacherResultsPage() {
  const [assignedClasses, setAssignedClasses] = useState<ClassData[]>([])
  const [assignedSubjects, setAssignedSubjects] = useState<SubjectData[]>([])
  const [selectedClass, setSelectedClass] = useState<ClassData | null>(null)
  const [selectedSubject, setSelectedSubject] = useState<SubjectData | null>(null)
  const [enrolledStudents, setEnrolledStudents] = useState<Enrollment[]>([])
  const [currentSession, setCurrentSession] = useState<Session | null>(null)
  const [allSessions, setAllSessions] = useState<Session[]>([])
  const [selectedSession, setSelectedSession] = useState<Session | null>(null)
  const [viewMode, setViewMode] = useState<"current" | "archive">("current")
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingStudents, setIsLoadingStudents] = useState(false)
  const [isLoadingSubjects, setIsLoadingSubjects] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [scoreRecords, setScoreRecords] = useState<Record<string, ScoreRecord>>({})
  const [scoreErrors, setScoreErrors] = useState<Record<string, ScoreError>>({})
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [saveMessage, setSaveMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  const supabase = createClient()

  // CA / exam maxima depend on the class: Basic 7-9 and Unbasic 2 are
  // marked 15 / 15 / 70, every other class 20 / 20 / 60.
  const markScheme = getMarkScheme(selectedClass?.class_name)

  useEffect(() => {
    fetchTeacherClasses()
    fetchCurrentSession()
  }, [])

  useEffect(() => {
    if (selectedClass) {
      fetchTeacherSubjectsForClass()
    }
  }, [selectedClass])

  useEffect(() => {
    if (selectedClass && selectedSubject && currentSession) {
      fetchEnrolledStudents()
    }
  }, [selectedClass, selectedSubject, currentSession])

  const fetchCurrentSession = async () => {
    // Fetch all sessions
    const { data: sessions, error } = await supabase
      .from("academic_sessions")
      .select("*")
      .order("created_at", { ascending: false })

    if (sessions && sessions.length > 0) {
      setAllSessions(sessions)
      const active = sessions.find((s: Session) => s.is_active)
      if (active) {
        setCurrentSession(active)
        setSelectedSession(active)
      } else {
        setCurrentSession(sessions[0])
        setSelectedSession(sessions[0])
      }
    }
  }

  const fetchTeacherClasses = async () => {
    setIsLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      setIsLoading(false)
      return
    }

    // Get class IDs assigned to this teacher
    const { data: assignments, error: assignError } = await supabase
      .from("teacher_class_assignments")
      .select("class_id")
      .eq("teacher_id", user.id)

    if (assignError) {
      console.error("Error fetching assignments:", assignError)
      setIsLoading(false)
      return
    }
    
    if (!assignments || assignments.length === 0) {
      setAssignedClasses([])
      setIsLoading(false)
      return
    }

    // Get the class details
    const classIds = assignments.map((a: { class_id: string }) => a.class_id)
    const { data: classesData, error: classesError } = await supabase
      .from("classes")
      .select("id, class_name, description")
      .in("id", classIds)

    if (classesError) {
      console.error("Error fetching classes:", classesError)
    } else if (classesData) {
      setAssignedClasses(classesData)
      if (classesData.length > 0) {
        setSelectedClass(classesData[0])
      }
    }
    setIsLoading(false)
  }

  const fetchTeacherSubjectsForClass = async () => {
    if (!selectedClass) return
    
    setIsLoadingSubjects(true)
    setSelectedSubject(null)
    setAssignedSubjects([])

    // Get subjects assigned to this class from class_subjects table
    const { data: classSubjects, error: csError } = await supabase
      .from("class_subjects")
      .select("subject_id")
      .eq("class_id", selectedClass.id)

    if (csError) {
      console.error("Error fetching class subjects:", csError)
      setIsLoadingSubjects(false)
      return
    }

    if (!classSubjects || classSubjects.length === 0) {
      setAssignedSubjects([])
      setIsLoadingSubjects(false)
      return
    }

    // Get subject details
    const subjectIds = classSubjects.map((cs: { subject_id: string }) => cs.subject_id)
    const { data: subjectsData, error: subjectsError } = await supabase
      .from("subjects")
      .select("id, subject_name, subject_code")
      .in("id", subjectIds)

    if (subjectsError) {
      console.error("Error fetching subjects:", subjectsError)
    } else if (subjectsData) {
      setAssignedSubjects(subjectsData)
      if (subjectsData.length > 0) {
        setSelectedSubject(subjectsData[0])
      }
    }
    setIsLoadingSubjects(false)
  }

  const fetchEnrolledStudents = useCallback(async () => {
    const activeSession = viewMode === "current" ? currentSession : selectedSession
    if (!selectedClass || !activeSession || !selectedSubject) return

    setIsLoadingStudents(true)

    try {
      const response = await fetch(
        `/api/teacher/class-enrollments?classId=${selectedClass.id}&sessionId=${activeSession.id}`
      )
      if (!response.ok) {
        console.error("[v0] Error fetching enrollments, status:", response.status)
        setEnrolledStudents([])
        setScoreRecords({})
        setIsLoadingStudents(false)
        return
      }
      const { enrollments } = await response.json()

      if (!enrollments || enrollments.length === 0) {
        setEnrolledStudents([])
        setScoreRecords({})
        setIsLoadingStudents(false)
        return
      }

      setEnrolledStudents(enrollments)

      // Fetch existing scores
      const studentIds = enrollments.map((e: Enrollment) => e.student_id)
      await fetchExistingScores(studentIds)
    } catch (error) {
      console.error("[v0] Error fetching enrolled students:", error)
      setEnrolledStudents([])
      setScoreRecords({})
    }

    setIsLoadingStudents(false)
  }, [selectedClass, currentSession, selectedSession, selectedSubject, viewMode])

  const fetchExistingScores = async (studentIds: string[]) => {
    const activeSession = viewMode === "current" ? currentSession : selectedSession
    if (!selectedSubject || !activeSession) return

    const { data: scoresData, error: scoresError } = await supabase
      .from("student_scores")
      .select("*")
      .in("student_id", studentIds)
      .eq("subject_id", selectedSubject.id)
      .eq("academic_session_id", activeSession.id)
      .eq("term", activeSession.term)

    if (scoresError) {
      console.error("Error fetching scores:", scoresError)
      return
    }

    // Initialize score records
    const records: Record<string, ScoreRecord> = {}
    studentIds.forEach(id => {
      records[id] = { student_id: id, ca1: null, ca2: null, exam: null }
    })

    // Populate with existing scores
    if (scoresData) {
      scoresData.forEach((score: ScoreRecord) => {
        records[score.student_id] = {
          student_id: score.student_id,
          ca1: score.ca1,
          ca2: score.ca2,
          exam: score.exam
        }
      })
    }

    // Flag any stored mark that breaks this class's scheme — e.g. a CA of 18
    // saved before Basic 7-9 / Unbasic 2 moved to a 15-mark CA. Starting from
    // a fresh object also clears errors left over from the previous class.
    const errors: Record<string, ScoreError> = {}
    Object.values(records).forEach((r) => {
      const rowErrors: ScoreError = {
        ca1: validateScore(r.ca1, "ca1"),
        ca2: validateScore(r.ca2, "ca2"),
        exam: validateScore(r.exam, "exam"),
      }
      if (rowErrors.ca1 || rowErrors.ca2 || rowErrors.exam) errors[r.student_id] = rowErrors
    })

    setScoreRecords(records)
    setScoreErrors(errors)
    setHasUnsavedChanges(false)
  }

  const maxForField = (field: "ca1" | "ca2" | "exam"): number =>
    field === "exam" ? markScheme.examMax
      : field === "ca1" ? markScheme.ca1Max
      : markScheme.ca2Max

  const validateScore = (value: number | null, field: "ca1" | "ca2" | "exam"): string | undefined => {
    if (value === null || value === undefined) return undefined
    if (isNaN(value)) return "Must be a number"
    const max = maxForField(field)
    if (value < 0 || value > max) return `Must be 0-${max}`
    return undefined
  }

  const handleScoreChange = (studentId: string, field: "ca1" | "ca2" | "exam", value: string) => {
    const numValue = value === "" ? null : parseFloat(value)
    
    setScoreRecords(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        student_id: studentId,
        [field]: numValue
      }
    }))

    // Validate and set errors
    const error = validateScore(numValue, field)

    setScoreErrors(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        [field]: error
      }
    }))

    setHasUnsavedChanges(true)
    setSaveMessage(null)
  }

  const calculateTotal = (record: ScoreRecord): number | null => {
    const ca1 = record.ca1 ?? 0
    const ca2 = record.ca2 ?? 0
    const exam = record.exam ?? 0
    
    // Only calculate if at least one score is entered
    if (record.ca1 === null && record.ca2 === null && record.exam === null) {
      return null
    }
    
    return ca1 + ca2 + exam
  }

  const hasValidationErrors = (): boolean => {
    return Object.values(scoreErrors).some(errors => 
      errors.ca1 || errors.ca2 || errors.exam
    )
  }

  const handleSaveScores = async () => {
    const activeSession = viewMode === "current" ? currentSession : selectedSession
    if (!selectedClass || !selectedSubject || !activeSession) return

    if (hasValidationErrors()) {
      setSaveMessage({ type: "error", text: "Please fix validation errors before saving." })
      return
    }

    setIsSaving(true)
    setSaveMessage(null)
    
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      setSaveMessage({ type: "error", text: "You must be logged in to save scores." })
      setIsSaving(false)
      return
    }

    // Prepare records for upsert
    const recordsToSave = Object.values(scoreRecords)
      .filter(record => record.ca1 !== null || record.ca2 !== null || record.exam !== null)
      .map(record => ({
        student_id: record.student_id,
        subject_id: selectedSubject.id,
        class_id: selectedClass.id,
        academic_session_id: activeSession.id,
        term: activeSession.term,
        ca1: record.ca1,
        ca2: record.ca2,
        exam: record.exam,
        entered_by: user.id
      }))

    if (recordsToSave.length === 0) {
      setSaveMessage({ type: "error", text: "No scores to save." })
      setIsSaving(false)
      return
    }

    const { error } = await supabase
      .from("student_scores")
      .upsert(recordsToSave, {
        onConflict: "student_id,subject_id,class_id,academic_session_id,term"
      })

    if (error) {
      console.error("Error saving scores:", error)
      setSaveMessage({ type: "error", text: "Failed to save scores. Please try again." })
    } else {
      setHasUnsavedChanges(false)
      setSaveMessage({ type: "success", text: "Scores saved successfully!" })
    }
    setIsSaving(false)
  }

  const filteredStudents = enrolledStudents.filter((enrollment) => {
    const student = enrollment.students
    if (!student) return false
    return (
      student.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (student.admission_number && student.admission_number.toLowerCase().includes(searchQuery.toLowerCase()))
    )
  })

  // Calculate stats
  const stats = {
    total: enrolledStudents.length,
    entered: Object.values(scoreRecords).filter(r => r.ca1 !== null || r.ca2 !== null || r.exam !== null).length,
    complete: Object.values(scoreRecords).filter(r => r.ca1 !== null && r.ca2 !== null && r.exam !== null).length
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (assignedClasses.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Results Entry</h2>
          <p className="text-muted-foreground">Enter CA and Exam scores for students in your classes</p>
        </div>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Users className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium text-foreground mb-2">No Classes Assigned</h3>
            <p className="text-muted-foreground text-center max-w-md">
              You have not been assigned to any classes yet. Please contact the administrator to assign you to classes.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const activeSession = viewMode === "current" ? currentSession : selectedSession
  const archivedSessions = allSessions.filter(s => !s.is_active)
  const isArchiveMode = viewMode === "archive"

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Results Entry</h2>
          <p className="text-muted-foreground">
            Enter CA and Exam scores for students in your classes
            {activeSession && (
              <span className="ml-2 text-primary">
                ({activeSession.session_name} - {activeSession.term} Term)
                {isArchiveMode && <Badge variant="outline" className="ml-2 text-amber-600 border-amber-300">Archive</Badge>}
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Session Mode Tabs */}
      <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as "current" | "archive")}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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

          {/* Archive Session Selector */}
          {viewMode === "archive" && archivedSessions.length > 0 && (
            <Select
              value={selectedSession?.id || ""}
              onValueChange={(value) => {
                const session = allSessions.find(s => s.id === value)
                setSelectedSession(session || null)
              }}
            >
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
        </div>

        <TabsContent value="current" className="mt-4 space-y-6">
          {/* Class Selection */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {assignedClasses.map((cls) => (
          <Card
            key={cls.id}
            className={`cursor-pointer transition-all ${
              selectedClass?.id === cls.id
                ? "ring-2 ring-primary bg-primary/5"
                : "hover:bg-muted/50"
            }`}
            onClick={() => setSelectedClass(cls)}
          >
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <GraduationCap className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">{cls.class_name}</h3>
                    {cls.description && (
                      <p className="text-xs text-muted-foreground">{cls.description}</p>
                    )}
                  </div>
                </div>
                {selectedClass?.id === cls.id && (
                  <ChevronRight className="h-5 w-5 text-primary" />
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Subject Selection */}
      {selectedClass && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <BookOpen className="h-5 w-5" />
              Select Subject
            </CardTitle>
            <CardDescription>
              Choose a subject to enter scores for {selectedClass.class_name}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingSubjects ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : assignedSubjects.length === 0 ? (
              <div className="text-center py-6">
                <BookOpen className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
                <p className="text-muted-foreground">No subjects assigned for this class.</p>
              </div>
            ) : (
              <Select
                value={selectedSubject?.id || ""}
                onValueChange={(value) => {
                  const subject = assignedSubjects.find(s => s.id === value)
                  setSelectedSubject(subject || null)
                }}
              >
                <SelectTrigger className="w-full max-w-md">
                  <SelectValue placeholder="Select a subject" />
                </SelectTrigger>
                <SelectContent>
                  {assignedSubjects.map((subject) => (
                    <SelectItem key={subject.id} value={subject.id}>
                      {subject.subject_name} {subject.subject_code && `(${subject.subject_code})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </CardContent>
        </Card>
      )}

      {/* Score Entry Section */}
      {selectedClass && selectedSubject && (
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Score Entry - {selectedSubject.subject_name}
                </CardTitle>
                <CardDescription>
                  {selectedClass.class_name} | {enrolledStudents.length} student{enrolledStudents.length !== 1 ? "s" : ""} enrolled
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {hasUnsavedChanges && (
                  <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">
                    Unsaved Changes
                  </Badge>
                )}
                <Button
                  onClick={handleSaveScores}
                  disabled={isSaving || !hasUnsavedChanges || hasValidationErrors()}
                >
                  {isSaving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  Save Scores
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Save Message */}
            {saveMessage && (
              <div className={`flex items-center gap-2 p-3 rounded-lg ${
                saveMessage.type === "success" 
                  ? "bg-green-50 text-green-700 border border-green-200" 
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}>
                {saveMessage.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertCircle className="h-4 w-4" />
                )}
                {saveMessage.text}
              </div>
            )}

            {/* Stats Summary */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-lg bg-muted/50 text-center">
                <p className="text-xs text-muted-foreground">Total Students</p>
                <p className="text-lg font-bold">{stats.total}</p>
              </div>
              <div className="p-3 rounded-lg bg-blue-50 text-center">
                <p className="text-xs text-blue-700">Scores Entered</p>
                <p className="text-lg font-bold text-blue-700">{stats.entered}</p>
              </div>
              <div className="p-3 rounded-lg bg-green-50 text-center">
                <p className="text-xs text-green-700">Fully Complete</p>
                <p className="text-lg font-bold text-green-700">{stats.complete}</p>
              </div>
            </div>

            {/* Score Guide */}
            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground bg-muted/30 p-3 rounded-lg">
              <span className="font-medium">Score Ranges:</span>
              <Badge variant="outline">CA1: 0-{markScheme.ca1Max}</Badge>
              <Badge variant="outline">CA2: 0-{markScheme.ca2Max}</Badge>
              <Badge variant="outline">Exam: 0-{markScheme.examMax}</Badge>
              <Badge variant="outline">Total: 0-{markScheme.totalMax}</Badge>
            </div>

            {/* Search */}
            <div className="relative max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search students..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* Score Entry Table */}
            {isLoadingStudents ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="text-center py-12">
                <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium text-foreground mb-2">
                  {searchQuery ? "No students match your search" : "No students enrolled"}
                </h3>
                <p className="text-muted-foreground">
                  {searchQuery
                    ? "Try adjusting your search criteria"
                    : "No students are enrolled in this class for the current session"}
                </p>
              </div>
            ) : (
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[50px]">#</TableHead>
                      <TableHead>Student Name</TableHead>
                      <TableHead>Student ID</TableHead>
                      <TableHead className="w-[120px] text-center">CA1 (0-{markScheme.ca1Max})</TableHead>
                      <TableHead className="w-[120px] text-center">CA2 (0-{markScheme.ca2Max})</TableHead>
                      <TableHead className="w-[120px] text-center">Exam (0-{markScheme.examMax})</TableHead>
                      <TableHead className="w-[100px] text-center">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredStudents.map((enrollment, index) => {
                      const student = enrollment.students
                      const record = scoreRecords[student.id] || { student_id: student.id, ca1: null, ca2: null, exam: null }
                      const errors = scoreErrors[student.id] || {}
                      const total = calculateTotal(record)

                      return (
                        <TableRow key={enrollment.id}>
                          <TableCell className="font-medium text-muted-foreground">
                            {index + 1}
                          </TableCell>
                          <TableCell>
                            <div>
                              <p className="font-medium">{student.full_name}</p>
                              <p className="text-xs text-muted-foreground">{student.email}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {(student as any).student_id || "N/A"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <Input
                                type="number"
                                min="0"
                                max={markScheme.ca1Max}
                                step="0.5"
                                placeholder={`0-${markScheme.ca1Max}`}
                                value={record.ca1 ?? ""}
                                onChange={(e) => handleScoreChange(student.id, "ca1", e.target.value)}
                                className={`w-full text-center ${errors.ca1 ? "border-red-500 focus-visible:ring-red-500" : ""}`}
                              />
                              {errors.ca1 && (
                                <p className="text-xs text-red-500 text-center">{errors.ca1}</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <Input
                                type="number"
                                min="0"
                                max={markScheme.ca2Max}
                                step="0.5"
                                placeholder={`0-${markScheme.ca2Max}`}
                                value={record.ca2 ?? ""}
                                onChange={(e) => handleScoreChange(student.id, "ca2", e.target.value)}
                                className={`w-full text-center ${errors.ca2 ? "border-red-500 focus-visible:ring-red-500" : ""}`}
                              />
                              {errors.ca2 && (
                                <p className="text-xs text-red-500 text-center">{errors.ca2}</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <Input
                                type="number"
                                min="0"
                                max={markScheme.examMax}
                                step="0.5"
                                placeholder={`0-${markScheme.examMax}`}
                                value={record.exam ?? ""}
                                onChange={(e) => handleScoreChange(student.id, "exam", e.target.value)}
                                className={`w-full text-center ${errors.exam ? "border-red-500 focus-visible:ring-red-500" : ""}`}
                              />
                              {errors.exam && (
                                <p className="text-xs text-red-500 text-center">{errors.exam}</p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <div className={`font-bold text-lg ${
                              total === null 
                                ? "text-muted-foreground" 
                                : total >= 70 
                                  ? "text-green-600" 
                                  : total >= 50 
                                    ? "text-blue-600" 
                                    : total >= 40 
                                      ? "text-yellow-600" 
                                      : "text-red-600"
                            }`}>
                              {total !== null ? total : "-"}
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
        </TabsContent>

        <TabsContent value="archive" className="mt-4 space-y-6">
          {archivedSessions.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Archive className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium text-foreground mb-2">No Archived Terms</h3>
                <p className="text-muted-foreground text-center max-w-md">
                  There are no past terms to view. Results from previous terms will appear here once a new term becomes active.
                </p>
              </CardContent>
            </Card>
          ) : !selectedSession ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Calendar className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium text-foreground mb-2">Select a Past Term</h3>
                <p className="text-muted-foreground text-center max-w-md">
                  Choose a past term from the dropdown above to view archived results.
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Class Selection for Archive */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {assignedClasses.map((cls) => (
                  <Card
                    key={cls.id}
                    className={`cursor-pointer transition-all ${
                      selectedClass?.id === cls.id
                        ? "ring-2 ring-primary bg-primary/5"
                        : "hover:bg-muted/50"
                    }`}
                    onClick={() => setSelectedClass(cls)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-primary/10">
                            <GraduationCap className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-foreground">{cls.class_name}</h3>
                            {cls.description && (
                              <p className="text-xs text-muted-foreground">{cls.description}</p>
                            )}
                          </div>
                        </div>
                        {selectedClass?.id === cls.id && (
                          <ChevronRight className="h-5 w-5 text-primary" />
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Subject Selection for Archive */}
              {selectedClass && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <BookOpen className="h-5 w-5" />
                      Select Subject (Archive)
                    </CardTitle>
                    <CardDescription>
                      View archived scores for {selectedClass.class_name} - {selectedSession.session_name} ({selectedSession.term} Term)
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {isLoadingSubjects ? (
                      <div className="flex items-center justify-center py-6">
                        <Loader2 className="h-6 w-6 animate-spin text-primary" />
                      </div>
                    ) : assignedSubjects.length === 0 ? (
                      <div className="text-center py-6">
                        <BookOpen className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
                        <p className="text-muted-foreground">No subjects assigned for this class.</p>
                      </div>
                    ) : (
                      <Select
                        value={selectedSubject?.id || ""}
                        onValueChange={(value) => {
                          const subject = assignedSubjects.find(s => s.id === value)
                          setSelectedSubject(subject || null)
                        }}
                      >
                        <SelectTrigger className="w-full max-w-md">
                          <SelectValue placeholder="Select a subject" />
                        </SelectTrigger>
                        <SelectContent>
                          {assignedSubjects.map((subject) => (
                            <SelectItem key={subject.id} value={subject.id}>
                              {subject.subject_name} {subject.subject_code && `(${subject.subject_code})`}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Archive Score View (Read-Only) */}
              {selectedClass && selectedSubject && (
                <Card>
                  <CardHeader>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <Archive className="h-5 w-5" />
                          Archived Scores - {selectedSubject.subject_name}
                        </CardTitle>
                        <CardDescription>
                          {selectedClass.class_name} | {selectedSession.session_name} - {selectedSession.term} Term
                        </CardDescription>
                      </div>
                      <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                        Read Only (Archive)
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {isLoadingStudents ? (
                      <div className="flex items-center justify-center py-12">
                        <Loader2 className="h-8 w-8 animate-spin text-primary" />
                      </div>
                    ) : enrolledStudents.length === 0 ? (
                      <div className="text-center py-12">
                        <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                        <h3 className="text-lg font-medium mb-2">No Students Found</h3>
                        <p className="text-muted-foreground">
                          No student records found for this term.
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-md border">
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-muted/50">
                              <TableHead className="w-12">#</TableHead>
                              <TableHead>Student Name</TableHead>
                              <TableHead className="text-center w-24">CA1 ({markScheme.ca1Max})</TableHead>
                              <TableHead className="text-center w-24">CA2 ({markScheme.ca2Max})</TableHead>
                              <TableHead className="text-center w-24">Exam ({markScheme.examMax})</TableHead>
                              <TableHead className="text-center w-24">Total ({markScheme.totalMax})</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {filteredStudents.map((enrollment, index) => {
                              const student = enrollment.students
                              if (!student) return null
                              const record = scoreRecords[student.id] || { student_id: student.id, ca1: null, ca2: null, exam: null }
                              const total = calculateTotal(record)

                              return (
                                <TableRow key={enrollment.id}>
                                  <TableCell className="text-muted-foreground">{index + 1}</TableCell>
                                  <TableCell>
                                    <div>
                                      <p className="font-medium">{student.full_name}</p>
                                      <p className="text-xs text-muted-foreground">{student.admission_number || student.email}</p>
                                    </div>
                                  </TableCell>
                                  <TableCell className="text-center font-medium">
                                    {record.ca1 !== null ? record.ca1 : "-"}
                                  </TableCell>
                                  <TableCell className="text-center font-medium">
                                    {record.ca2 !== null ? record.ca2 : "-"}
                                  </TableCell>
                                  <TableCell className="text-center font-medium">
                                    {record.exam !== null ? record.exam : "-"}
                                  </TableCell>
                                  <TableCell className="text-center">
                                    <div className={`font-bold text-lg ${
                                      total === null 
                                        ? "text-muted-foreground" 
                                        : total >= 70 
                                          ? "text-green-600" 
                                          : total >= 50 
                                            ? "text-blue-600" 
                                            : total >= 40 
                                              ? "text-yellow-600" 
                                              : "text-red-600"
                                    }`}>
                                      {total !== null ? total : "-"}
                                    </div>
                                  </TableCell>
                                </TableRow>
                              )
                            })}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
