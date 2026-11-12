"use client"
// done it 
import { useState, useEffect } from "react"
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
  Search, 
  UserPlus,
  UserMinus,
  Loader2,
  Users,
  GraduationCap,
  ChevronRight,
  BookOpen,
  Plus,
  Trash2
} from "lucide-react"
import FeeStatusToggle from "@/components/common/FeeStatusToggle"
import type { FeeStatus } from "@/lib/supabase/fees"

interface ClassData {
  id: string
  class_name: string
  description: string | null
}

interface Student {
  id: string
  full_name: string
  email: string
  admission_number: string | null
  student_id?: string | null
  account_status: string
  fee_status: FeeStatus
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

interface Subject {
  id: string
  subject_name: string
  subject_code: string | null
}

interface ClassSubject {
  id: string
  subject_id: string
  class_id: string
  teacher_id: string | null
  subject: Subject
}

export default function TeacherClassesPage() {
  const [assignedClasses, setAssignedClasses] = useState<ClassData[]>([])
  const [selectedClass, setSelectedClass] = useState<ClassData | null>(null)
  const [enrolledStudents, setEnrolledStudents] = useState<Enrollment[]>([])
  const [availableStudents, setAvailableStudents] = useState<Student[]>([])
  const [currentSession, setCurrentSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingStudents, setIsLoadingStudents] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [addStudentSearch, setAddStudentSearch] = useState("")
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const [isRemoving, setIsRemoving] = useState<string | null>(null)
  
  // Subject management state
  const [classSubjects, setClassSubjects] = useState<ClassSubject[]>([])
  const [allSubjects, setAllSubjects] = useState<Subject[]>([])
  const [isLoadingSubjects, setIsLoadingSubjects] = useState(false)
  const [isAddSubjectDialogOpen, setIsAddSubjectDialogOpen] = useState(false)
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<Set<string>>(new Set())
  const [isAddingSubject, setIsAddingSubject] = useState(false)
  const [isRemovingSubject, setIsRemovingSubject] = useState<string | null>(null)
  const [currentTeacherId, setCurrentTeacherId] = useState<string | null>(null)
  const [subjectMessage, setSubjectMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null)

  const [removeError, setRemoveError] = useState<string | null>(null)

  const supabase = createClient()

  useEffect(() => {
    fetchTeacherClasses()
    fetchCurrentSession()
  }, [])

  useEffect(() => {
    if (selectedClass && currentSession) {
      fetchEnrolledStudents()
    }
  }, [selectedClass, currentSession])

  useEffect(() => {
    if (selectedClass && currentTeacherId) {
      fetchClassSubjects()
    }
  }, [selectedClass, currentTeacherId])

  const fetchCurrentSession = async () => {
    const { data, error } = await supabase
      .from("academic_sessions")
      .select("*")
      .eq("is_active", true)
      .single()

    if (data) {
      setCurrentSession(data)
    }
  }

  const fetchTeacherClasses = async () => {
    setIsLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      setIsLoading(false)
      return
    }
    
    setCurrentTeacherId(user.id)

    // Get class IDs assigned to this teacher first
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

  const fetchEnrolledStudents = async () => {
    if (!selectedClass || !currentSession) return
    
    setIsLoadingStudents(true)
    
    try {
      const response = await fetch(`/api/teacher/class-enrollments?classId=${selectedClass.id}&sessionId=${currentSession.id}`)
      if (!response.ok) {
        console.error("[v0] Error fetching enrollments from API, status:", response.status)
        setEnrolledStudents([])
        setIsLoadingStudents(false)
        return
      }
      
      const { enrollments } = await response.json()
      setEnrolledStudents(enrollments || [])
    } catch (error) {
      console.error("[v0] Error in fetchEnrolledStudents:", error)
      setEnrolledStudents([])
    }
    setIsLoadingStudents(false)
  }

  const fetchAvailableStudents = async () => {
    if (!selectedClass || !currentSession) return

    try {
      // Use the service-role API to get all students (bypasses RLS restrictions on teachers)
      const response = await fetch("/api/admin/students")
      if (!response.ok) {
        console.error("[v0] Error fetching students from API, status:", response.status)
        return
      }
      const { students: allStudents } = await response.json()

      // Filter to only active students — all are available since new table is empty
      const available = (allStudents || []).filter((s: { id: string; account_status: string }) =>
        s.account_status === "active"
      )
      setAvailableStudents(available)
    } catch (error) {
      console.error("[v0] Error in fetchAvailableStudents:", error)
    }
  }

  const handleAddStudent = async (studentId: string) => {
    if (!selectedClass || !currentSession) return
    
    setIsAdding(true)
    const { data: { user } } = await supabase.auth.getUser()

    // First check if there's an existing enrollment for this student in this class
    const { data: existingEnrollment } = await supabase
      .from("student_enrollments_v2")
      .select("id")
      .eq("student_id", studentId)
      .eq("class_id", selectedClass.id)
      .eq("session_id", currentSession.id)
      .maybeSingle()

    let error = null

    if (existingEnrollment) {
      // Already enrolled — nothing to do
      error = null
    } else {
      // Insert a new enrollment
      const { error: insertError } = await supabase
        .from("student_enrollments_v2")
        .insert({
          student_id: studentId,
          class_id: selectedClass.id,
          session_id: currentSession.id,
        })
      error = insertError
    }

    if (error) {
      console.error("Error adding student:", error)
      if (error.message?.includes("already") || error.code === "23505") {
        alert("This student is already enrolled in another class. Please remove them from their current class first before adding them to a new one.")
      } else {
        alert("Failed to add student. Please try again.")
      }
    } else {
      await fetchEnrolledStudents()
      await fetchAvailableStudents()
    }
    setIsAdding(false)
  }

  const handleRemoveStudent = async (enrollmentId: string) => {
    if (!confirm("Are you sure you want to remove this student from the class?")) {
      return
    }

    setIsRemoving(enrollmentId)
    setRemoveError(null)

    const { error } = await supabase
      .from("student_enrollments_v2")
      .delete()
      .eq("id", enrollmentId)

    if (error) {
      console.error("Error removing student:", error)
      setRemoveError("Failed to remove student. Please check your permissions and try again.")
    } else {
      await fetchEnrolledStudents()
    }
    setIsRemoving(null)
  }

  const openAddDialog = () => {
    setIsAddDialogOpen(true)
    fetchAvailableStudents()
  }

  const fetchClassSubjects = async () => {
    if (!selectedClass || !currentTeacherId) return
    
    setIsLoadingSubjects(true)
    setSubjectMessage(null)
    
    // Get subjects assigned to this class BY THIS TEACHER
    const { data: classSubjectsData, error: csError } = await supabase
      .from("class_subjects")
      .select("id, subject_id, class_id, teacher_id")
      .eq("class_id", selectedClass.id)
      .eq("teacher_id", currentTeacherId)

    if (csError) {
      console.error("Error fetching class subjects:", csError)
      setIsLoadingSubjects(false)
      return
    }

    if (!classSubjectsData || classSubjectsData.length === 0) {
      setClassSubjects([])
      setIsLoadingSubjects(false)
      return
    }

    // Get subject details
    const subjectIds = classSubjectsData.map((cs: Omit<ClassSubject, "subject">) => cs.subject_id)
    const { data: subjectsData, error: subjectsError } = await supabase
      .from("subjects")
      .select("id, subject_name, subject_code")
      .in("id", subjectIds)

    if (subjectsError) {
      console.error("Error fetching subjects:", subjectsError)
      setClassSubjects([])
      setIsLoadingSubjects(false)
      return
    }

    // Combine the data
    const subjectMap = new Map<string, Subject>(subjectsData?.map((s: Subject) => [s.id, s]) || [])
    const combined: ClassSubject[] = classSubjectsData.map((cs: Omit<ClassSubject, "subject">) => ({
      ...cs,
      subject: subjectMap.get(cs.subject_id) as Subject
    }))
    
    setClassSubjects(combined)
    setIsLoadingSubjects(false)
  }

  const fetchAllSubjects = async () => {
    const { data, error } = await supabase
      .from("subjects")
      .select("id, subject_name, subject_code")
      .order("subject_name")

    if (error) {
      console.error("Error fetching all subjects:", error)
      return
    }

    setAllSubjects(data || [])
  }

  const openAddSubjectDialog = () => {
    setIsAddSubjectDialogOpen(true)
    setSelectedSubjectIds(new Set())
    setSubjectMessage(null)
    fetchAllSubjects()
  }

  const toggleSubjectSelection = (subjectId: string) => {
    setSelectedSubjectIds(prev => {
      const newSet = new Set(prev)
      if (newSet.has(subjectId)) {
        newSet.delete(subjectId)
      } else {
        newSet.add(subjectId)
      }
      return newSet
    })
  }

  const handleAddSubjects = async () => {
    if (!selectedClass || !currentTeacherId || selectedSubjectIds.size === 0) return
    
    setIsAddingSubject(true)
    setSubjectMessage(null)
    
    // Insert all selected subjects
    const insertData = Array.from(selectedSubjectIds).map(subjectId => ({
      class_id: selectedClass.id,
      subject_id: subjectId,
      teacher_id: currentTeacherId,
      added_by: currentTeacherId
    }))

    const { error } = await supabase
      .from("class_subjects")
      .insert(insertData)

    if (error) {
      console.error("Error adding subjects:", error)
      if (error.code === "23505") {
        setSubjectMessage({ type: 'error', text: 'Some subjects are already assigned to this class.' })
      } else {
        setSubjectMessage({ type: 'error', text: 'Failed to add subjects. Please try again.' })
      }
    } else {
      await fetchClassSubjects()
      setIsAddSubjectDialogOpen(false)
      setSelectedSubjectIds(new Set())
      setSubjectMessage({ type: 'success', text: `${insertData.length} subject(s) added successfully!` })
    }
    setIsAddingSubject(false)
  }

  const handleRemoveSubject = async (classSubjectId: string) => {
    if (!confirm("Are you sure you want to remove this subject from the class?")) {
      return
    }

    setIsRemovingSubject(classSubjectId)
    
    const { error } = await supabase
      .from("class_subjects")
      .delete()
      .eq("id", classSubjectId)

    if (error) {
      console.error("Error removing subject:", error)
      alert("Failed to remove subject. Please try again.")
    } else {
      await fetchClassSubjects()
    }
    setIsRemovingSubject(null)
  }

  // Get subjects not yet added to the class by this teacher
  const availableSubjectsForClass = allSubjects.filter(
    s => !classSubjects.some(cs => cs.subject_id === s.id)
  )
  
  // Get subjects already assigned by this teacher
  const assignedSubjectIds = new Set(classSubjects.map(cs => cs.subject_id))

  const filteredEnrolledStudents = enrolledStudents.filter((enrollment) => {
    const student = enrollment.students
    if (!student) return false
    return (
      student.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (student.admission_number && student.admission_number.toLowerCase().includes(searchQuery.toLowerCase()))
    )
  })

  const filteredAvailableStudents = availableStudents.filter((student) => {
    const name = (student.full_name || "").toLowerCase()
    const email = (student.email || "").toLowerCase()
    const admNo = (student.admission_number || "").toLowerCase()
    const query = addStudentSearch.toLowerCase()
    return name.includes(query) || email.includes(query) || admNo.includes(query)
  })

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
          <h2 className="text-2xl font-bold text-foreground">My Classes</h2>
          <p className="text-muted-foreground">Manage students in your assigned classes</p>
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

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">My Classes</h2>
          <p className="text-muted-foreground">
            Manage students in your assigned classes
            {currentSession && <span className="ml-2 text-primary">({currentSession.session_name} - {currentSession.term} Term)</span>}
          </p>
        </div>
      </div>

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

      {/* Students and Subjects in Selected Class */}
      {selectedClass && (
        <Tabs defaultValue="students" className="space-y-4">
          <TabsList>
            <TabsTrigger value="students" className="gap-2">
              <Users className="h-4 w-4" />
              Students ({enrolledStudents.length})
            </TabsTrigger>
            <TabsTrigger value="subjects" className="gap-2">
              <BookOpen className="h-4 w-4" />
              Subjects ({classSubjects.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="students">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Students in {selectedClass.class_name}</CardTitle>
                  <CardDescription>
                    {enrolledStudents.length} student{enrolledStudents.length !== 1 ? "s" : ""} enrolled
                  </CardDescription>
                </div>
                <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                  <DialogTrigger asChild>
                    <Button onClick={openAddDialog}>
                      <UserPlus className="mr-2 h-4 w-4" />
                      Add Student
                    </Button>
                  </DialogTrigger>
              <DialogContent className="w-[calc(100%-2rem)] max-w-lg rounded-lg p-0 gap-0 overflow-hidden">
                <DialogHeader className="px-5 pt-5 pb-4 border-b">
                  <DialogTitle>Add Student to {selectedClass.class_name}</DialogTitle>
                  <DialogDescription>
                    Search and select a student to add to this class
                  </DialogDescription>
                </DialogHeader>
                <div className="px-5 pt-4 pb-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by name, email, or ID..."
                      value={addStudentSearch}
                      onChange={(e) => setAddStudentSearch(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="overflow-y-auto divide-y mx-5 mb-5 mt-2 rounded-md border" style={{ maxHeight: "min(320px, 45vh)" }}>
                  {filteredAvailableStudents.length === 0 ? (
                    <div className="p-8 text-center text-muted-foreground text-sm">
                      {availableStudents.length === 0
                        ? "No available students to add"
                        : "No students match your search"}
                    </div>
                  ) : (
                    filteredAvailableStudents.map((student) => (
                      <div
                        key={student.id}
                        className="flex items-center gap-3 px-4 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-sm text-foreground truncate">
                            {student.full_name || "Unnamed Student"}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {student.admission_number
                              ? `${student.admission_number} · ${student.email}`
                              : student.email}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          className="shrink-0 ml-auto"
                          onClick={() => handleAddStudent(student.id)}
                          disabled={isAdding}
                        >
                          {isAdding ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <>
                              <UserPlus className="mr-1 h-3 w-3" />
                              Add
                            </>
                          )}
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </DialogContent>
            </Dialog>
          </CardHeader>
          <CardContent>
            {removeError && (
              <div className="mb-4 flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                <span>{removeError}</span>
                <button className="ml-auto text-destructive/70 hover:text-destructive" onClick={() => setRemoveError(null)}>✕</button>
              </div>
            )}
            <div className="mb-4">
              <div className="relative max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search enrolled students..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            {isLoadingStudents ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : filteredEnrolledStudents.length === 0 ? (
              <div className="text-center py-12">
                <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium text-foreground mb-2">
                  {searchQuery ? "No students match your search" : "No students enrolled"}
                </h3>
                <p className="text-muted-foreground mb-4">
                  {searchQuery
                    ? "Try adjusting your search criteria"
                    : "Add students to this class using the button above"}
                </p>
              </div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Student ID</TableHead>
                      <TableHead>Fee Status</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEnrolledStudents.map((enrollment) => (
                      <TableRow key={enrollment.id}>
                        <TableCell className="font-medium">
                          {enrollment.students?.full_name || "Unknown"}
                        </TableCell>
                        <TableCell>{enrollment.students?.email || "-"}</TableCell>
                        <TableCell className="font-mono text-sm">
                          {enrollment.students?.student_id || enrollment.students?.admission_number || "-"}
                        </TableCell>
                        <TableCell>
                          <FeeStatusToggle
                            studentId={enrollment.students?.id}
                            initialStatus={enrollment.students?.fee_status ?? "unpaid"}
                            onStatusChange={(s) => {
                              setEnrolledStudents(prev =>
                                prev.map(e =>
                                  e.id === enrollment.id
                                    ? { ...e, students: { ...e.students, fee_status: s } }
                                    : e
                                )
                              )
                            }}
                          />
                        </TableCell>
                        <TableCell>
                          <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
                            Enrolled
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => handleRemoveStudent(enrollment.id)}
                            disabled={isRemoving === enrollment.id}
                          >
                            {isRemoving === enrollment.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <>
                                <UserMinus className="mr-1 h-4 w-4" />
                                Remove
                              </>
                            )}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
          </TabsContent>

          <TabsContent value="subjects">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>My Subjects in {selectedClass.class_name}</CardTitle>
                  <CardDescription>
                    {classSubjects.length} subject{classSubjects.length !== 1 ? "s" : ""} you teach in this class
                  </CardDescription>
                </div>
                <Dialog open={isAddSubjectDialogOpen} onOpenChange={setIsAddSubjectDialogOpen}>
                  <DialogTrigger asChild>
                    <Button onClick={openAddSubjectDialog}>
                      <Plus className="mr-2 h-4 w-4" />
                      Add Subjects
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-lg">
                    <DialogHeader>
                      <DialogTitle>Select Subjects for {selectedClass.class_name}</DialogTitle>
                      <DialogDescription>
                        Choose the subjects you teach in this class. You can select multiple subjects.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      {availableSubjectsForClass.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <BookOpen className="h-10 w-10 mx-auto mb-3 opacity-50" />
                          <p>All available subjects have been assigned to this class.</p>
                        </div>
                      ) : (
                        <div className="max-h-[300px] overflow-y-auto border rounded-md p-2 space-y-1">
                          {allSubjects.map((subject) => {
                            const isAssigned = assignedSubjectIds.has(subject.id)
                            const isSelected = selectedSubjectIds.has(subject.id)
                            return (
                              <label
                                key={subject.id}
                                className={`flex items-center gap-3 p-3 rounded-md cursor-pointer transition-colors ${
                                  isAssigned 
                                    ? "bg-muted/50 opacity-60 cursor-not-allowed" 
                                    : isSelected 
                                      ? "bg-primary/10 border border-primary" 
                                      : "hover:bg-muted"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isSelected || isAssigned}
                                  disabled={isAssigned}
                                  onChange={() => !isAssigned && toggleSubjectSelection(subject.id)}
                                  className="h-4 w-4 rounded border-input"
                                />
                                <div className="flex-1">
                                  <span className="font-medium">{subject.subject_name}</span>
                                  {subject.subject_code && (
                                    <Badge variant="secondary" className="ml-2 text-xs">
                                      {subject.subject_code}
                                    </Badge>
                                  )}
                                </div>
                                {isAssigned && (
                                  <Badge variant="outline" className="text-xs">Already Added</Badge>
                                )}
                              </label>
                            )
                          })}
                        </div>
                      )}
                      {selectedSubjectIds.size > 0 && (
                        <p className="text-sm text-muted-foreground">
                          {selectedSubjectIds.size} subject{selectedSubjectIds.size !== 1 ? "s" : ""} selected
                        </p>
                      )}
                    </div>
                    <DialogFooter>
                      <Button
                        variant="outline"
                        onClick={() => setIsAddSubjectDialogOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={handleAddSubjects}
                        disabled={selectedSubjectIds.size === 0 || isAddingSubject}
                      >
                        {isAddingSubject ? (
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        ) : (
                          <Plus className="h-4 w-4 mr-2" />
                        )}
                        Add {selectedSubjectIds.size > 0 ? `${selectedSubjectIds.size} Subject${selectedSubjectIds.size !== 1 ? "s" : ""}` : "Subjects"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                {/* Success/Error Message */}
                {subjectMessage && (
                  <div className={`mb-4 p-3 rounded-md ${
                    subjectMessage.type === 'success' 
                      ? 'bg-green-50 text-green-800 border border-green-200' 
                      : 'bg-red-50 text-red-800 border border-red-200'
                  }`}>
                    {subjectMessage.text}
                  </div>
                )}
                
                {isLoadingSubjects ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  </div>
                ) : classSubjects.length === 0 ? (
                  <div className="text-center py-12">
                    <BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium text-foreground mb-2">
                      No subjects assigned yet
                    </h3>
                    <p className="text-muted-foreground mb-4">
                      Select the subjects you teach in this class using the button above
                    </p>
                  </div>
                ) : (
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Subject Name</TableHead>
                          <TableHead>Subject Code</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {classSubjects.map((cs) => (
                          <TableRow key={cs.id}>
                            <TableCell className="font-medium">
                              {cs.subject?.subject_name || "Unknown"}
                            </TableCell>
                            <TableCell>
                              {cs.subject?.subject_code ? (
                                <Badge variant="secondary">{cs.subject.subject_code}</Badge>
                              ) : "-"}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                onClick={() => handleRemoveSubject(cs.id)}
                                disabled={isRemovingSubject === cs.id}
                              >
                                {isRemovingSubject === cs.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <>
                                    <Trash2 className="mr-1 h-4 w-4" />
                                    Remove
                                  </>
                                )}
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}
