"use client"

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
} from "@/components/ui/dialog"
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
  BookOpen,
  GraduationCap,
  Search,
  UserPlus,
  UserMinus,
  Users,
  ChevronRight
} from "lucide-react"

interface Subject {
  id: string
  subject_name: string
  subject_code: string | null
}

interface ClassData {
  id: string
  class_name: string
}

interface SubjectAssignment {
  id: string
  subject_id: string
  class_id: string
  subjects: Subject
  classes: ClassData
}

interface Student {
  id: string
  full_name: string
  email: string
  admission_number: string | null
  account_status: string
}

interface SubjectEnrollment {
  id: string
  student_id: string
  subject_id: string
  class_id: string
  academic_session_id: string
  status: string
  users: Student
}

interface Session {
  id: string
  session_name: string
  term: string
  is_active: boolean
}

// Row shapes returned by the .select(...) calls below (before joining in related records)
type SubjectAssignmentRow = Omit<SubjectAssignment, "subjects" | "classes">
type SubjectEnrollmentRow = Omit<SubjectEnrollment, "users">

export default function TeacherSubjectsPage() {
  const [assignments, setAssignments] = useState<SubjectAssignment[]>([])
  const [selectedAssignment, setSelectedAssignment] = useState<SubjectAssignment | null>(null)
  const [enrolledStudents, setEnrolledStudents] = useState<SubjectEnrollment[]>([])
  const [availableStudents, setAvailableStudents] = useState<Student[]>([])
  const [currentSession, setCurrentSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingStudents, setIsLoadingStudents] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [addStudentSearch, setAddStudentSearch] = useState("")
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const [isRemoving, setIsRemoving] = useState<string | null>(null)

  const supabase = createClient()

  useEffect(() => {
    fetchSubjectAssignments()
    fetchCurrentSession()
  }, [])

  useEffect(() => {
    if (selectedAssignment && currentSession) {
      fetchEnrolledStudents()
    }
  }, [selectedAssignment, currentSession])

  const fetchCurrentSession = async () => {
    const { data } = await supabase
      .from("academic_sessions")
      .select("*")
      .eq("is_active", true)
      .single()

    if (data) {
      setCurrentSession(data)
    }
  }

  const fetchSubjectAssignments = async () => {
    setIsLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      setIsLoading(false)
      return
    }

    // Get assignments first
    const { data: assignmentData, error: assignError } = await supabase
      .from("teacher_subject_assignments")
      .select("id, subject_id, class_id")
      .eq("teacher_id", user.id)

    if (assignError) {
      console.error("Error fetching subject assignments:", assignError)
      setIsLoading(false)
      return
    }
    
    if (!assignmentData || assignmentData.length === 0) {
      setAssignments([])
      setIsLoading(false)
      return
    }

    // Get unique subject and class IDs
    const subjectIds = [...new Set(assignmentData.map((a: SubjectAssignmentRow) => a.subject_id))]
    const classIds = [...new Set(assignmentData.map((a: SubjectAssignmentRow) => a.class_id))]

    // Fetch subjects and classes in parallel
    const [subjectsResult, classesResult] = await Promise.all([
      supabase.from("subjects").select("id, subject_name, subject_code").in("id", subjectIds),
      supabase.from("classes").select("id, class_name").in("id", classIds)
    ])

    if (subjectsResult.error) {
      console.error("Error fetching subjects:", subjectsResult.error)
    }
    if (classesResult.error) {
      console.error("Error fetching classes:", classesResult.error)
    }

    // Create lookup maps
    const subjectMap = new Map<string, Subject>(subjectsResult.data?.map((s: Subject) => [s.id, s]) || [])
    const classMap = new Map<string, ClassData>(classesResult.data?.map((c: ClassData) => [c.id, c]) || [])

    // Combine the data
    const processedData: SubjectAssignment[] = assignmentData.map((a: SubjectAssignmentRow) => ({
      id: a.id,
      subject_id: a.subject_id,
      class_id: a.class_id,
      subjects: subjectMap.get(a.subject_id) as Subject,
      classes: classMap.get(a.class_id) as ClassData
    })).filter((a: SubjectAssignment) => a.subjects && a.classes)
    
    setAssignments(processedData)
    if (processedData.length > 0) {
      setSelectedAssignment(processedData[0])
    }
    setIsLoading(false)
  }

  const fetchEnrolledStudents = async () => {
    if (!selectedAssignment || !currentSession) return
    
    setIsLoadingStudents(true)
    
    // Get enrollments first
    const { data: enrollmentsData, error: enrollmentsError } = await supabase
      .from("student_subject_enrollments")
      .select("id, student_id, subject_id, class_id, academic_session_id, status")
      .eq("subject_id", selectedAssignment.subject_id)
      .eq("class_id", selectedAssignment.class_id)
      .eq("academic_session_id", currentSession.id)
      .eq("status", "active")

    if (enrollmentsError) {
      console.error("Error fetching subject enrollments:", enrollmentsError)
      setIsLoadingStudents(false)
      return
    }

    if (!enrollmentsData || enrollmentsData.length === 0) {
      setEnrolledStudents([])
      setIsLoadingStudents(false)
      return
    }

    // Get student details
    const studentIds = enrollmentsData.map((e: SubjectEnrollmentRow) => e.student_id)
    const { data: studentsData, error: studentsError } = await supabase
      .from("users")
      .select("id, full_name, email, admission_number, account_status")
      .in("id", studentIds)

    if (studentsError) {
      console.error("Error fetching students:", studentsError)
      setEnrolledStudents([])
      setIsLoadingStudents(false)
      return
    }

    // Combine the data
    const studentMap = new Map<string, Student>(studentsData?.map((s: Student) => [s.id, s]) || [])
    const enrollments: SubjectEnrollment[] = enrollmentsData.map((e: SubjectEnrollmentRow) => ({
      ...e,
      users: studentMap.get(e.student_id) as Student
    }))
    
    setEnrolledStudents(enrollments)
    setIsLoadingStudents(false)
  }

  const fetchAvailableStudents = async () => {
    if (!selectedAssignment || !currentSession) return

    // Get all active students not already enrolled in this subject for this class/session
    const { data: allStudents, error: studentsError } = await supabase
      .from("users")
      .select("id, full_name, email, admission_number, account_status")
      .eq("role", "student")
      .eq("account_status", "active")

    if (studentsError) {
      console.error("Error fetching students:", studentsError)
      return
    }

    // Filter out already enrolled students
    const enrolledIds = enrolledStudents.map(e => e.student_id)
    const available = (allStudents || []).filter((s: Student) => !enrolledIds.includes(s.id))
    setAvailableStudents(available)
  }

  const handleAddStudent = async (studentId: string) => {
    if (!selectedAssignment || !currentSession) return
    
    setIsAdding(true)
    const { data: { user } } = await supabase.auth.getUser()

    const { error } = await supabase
      .from("student_subject_enrollments")
      .insert({
        student_id: studentId,
        subject_id: selectedAssignment.subject_id,
        class_id: selectedAssignment.class_id,
        academic_session_id: currentSession.id,
        enrolled_by: user?.id,
        status: "active"
      })

    if (error) {
      console.error("Error adding student to subject:", error)
      if (error.code === "23505") {
        alert("This student is already enrolled in this subject.")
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
    if (!confirm("Are you sure you want to remove this student from the subject?")) {
      return
    }

    setIsRemoving(enrollmentId)
    
    const { error } = await supabase
      .from("student_subject_enrollments")
      .update({ status: "withdrawn" })
      .eq("id", enrollmentId)

    if (error) {
      console.error("Error removing student from subject:", error)
    } else {
      await fetchEnrolledStudents()
    }
    setIsRemoving(null)
  }

  const openAddDialog = () => {
    setIsAddDialogOpen(true)
    setAddStudentSearch("")
    fetchAvailableStudents()
  }

  const filteredEnrolledStudents = enrolledStudents.filter((enrollment) => {
    const student = enrollment.users
    if (!student) return false
    return (
      student.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      student.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (student.admission_number && student.admission_number.toLowerCase().includes(searchQuery.toLowerCase()))
    )
  })

  const filteredAvailableStudents = availableStudents.filter((student) => {
    return (
      student.full_name.toLowerCase().includes(addStudentSearch.toLowerCase()) ||
      student.email.toLowerCase().includes(addStudentSearch.toLowerCase()) ||
      (student.admission_number && student.admission_number.toLowerCase().includes(addStudentSearch.toLowerCase()))
    )
  })

  // Group assignments by subject for the stats
  const groupedBySubject = assignments.reduce((acc, assignment) => {
    const subjectId = assignment.subject_id
    if (!acc[subjectId]) {
      acc[subjectId] = {
        subject: assignment.subjects,
        classes: []
      }
    }
    acc[subjectId].classes.push(assignment.classes)
    return acc
  }, {} as Record<string, { subject: Subject; classes: ClassData[] }>)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (assignments.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-foreground">My Subjects</h2>
          <p className="text-muted-foreground">Manage students in your assigned subjects</p>
        </div>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <BookOpen className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium text-foreground mb-2">No Subjects Assigned</h3>
            <p className="text-muted-foreground text-center max-w-md">
              You have not been assigned to teach any subjects yet. Please contact the administrator to assign you subjects.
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
          <h2 className="text-2xl font-bold text-foreground">My Subjects</h2>
          <p className="text-muted-foreground">
            Manage students in your assigned subjects
            {currentSession && <span className="ml-2 text-primary">({currentSession.session_name} - {currentSession.term} Term)</span>}
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-primary/10">
                <BookOpen className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Subjects</p>
                <p className="text-2xl font-bold">{Object.keys(groupedBySubject).length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-primary/10">
                <GraduationCap className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Class Assignments</p>
                <p className="text-2xl font-bold">{assignments.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Subject-Class Assignment Selection */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {assignments.map((assignment) => (
          <Card
            key={assignment.id}
            className={`cursor-pointer transition-all ${
              selectedAssignment?.id === assignment.id
                ? "ring-2 ring-primary bg-primary/5"
                : "hover:bg-muted/50"
            }`}
            onClick={() => setSelectedAssignment(assignment)}
          >
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <BookOpen className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">{assignment.subjects?.subject_name}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="secondary" className="text-xs">
                        {assignment.classes?.class_name}
                      </Badge>
                    </div>
                  </div>
                </div>
                {selectedAssignment?.id === assignment.id && (
                  <ChevronRight className="h-5 w-5 text-primary" />
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Students Enrolled in Selected Subject */}
      {selectedAssignment && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>
                Students in {selectedAssignment.subjects?.subject_name} - {selectedAssignment.classes?.class_name}
              </CardTitle>
              <CardDescription>
                {enrolledStudents.length} student{enrolledStudents.length !== 1 ? "s" : ""} enrolled in this subject
              </CardDescription>
            </div>
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button onClick={openAddDialog}>
                  <UserPlus className="mr-2 h-4 w-4" />
                  Add Student
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>
                    Add Student to {selectedAssignment.subjects?.subject_name}
                  </DialogTitle>
                  <DialogDescription>
                    Search and select students to enroll in {selectedAssignment.subjects?.subject_name} for {selectedAssignment.classes?.class_name}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by name, email, or admission number..."
                      value={addStudentSearch}
                      onChange={(e) => setAddStudentSearch(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                  <div className="max-h-[400px] overflow-y-auto border rounded-md">
                    {filteredAvailableStudents.length === 0 ? (
                      <div className="p-8 text-center text-muted-foreground">
                        {availableStudents.length === 0
                          ? "No available students to add"
                          : "No students match your search"}
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Name</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead>Admission No.</TableHead>
                            <TableHead className="text-right">Action</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredAvailableStudents.map((student) => (
                            <TableRow key={student.id}>
                              <TableCell className="font-medium">{student.full_name}</TableCell>
                              <TableCell>{student.email}</TableCell>
                              <TableCell>{student.admission_number || "-"}</TableCell>
                              <TableCell className="text-right">
                                <Button
                                  size="sm"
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
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </CardHeader>
          <CardContent>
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
                    : "Add students to this subject using the button above"}
                </p>
              </div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Admission No.</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEnrolledStudents.map((enrollment) => (
                      <TableRow key={enrollment.id}>
                        <TableCell className="font-medium">
                          {enrollment.users?.full_name || "Unknown"}
                        </TableCell>
                        <TableCell>{enrollment.users?.email || "-"}</TableCell>
                        <TableCell>{enrollment.users?.admission_number || "-"}</TableCell>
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
      )}
    </div>
  )
}
