"use client"

import { useState, useEffect, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
  Loader2,
  Plus,
  FileText,
  Upload,
  X,
  Eye,
  Download,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileIcon,
  ImageIcon,
  FileCheck,
  Users,
  Calendar,
  Search,
  Trash2,
  ExternalLink,
  GraduationCap,
  BookOpen,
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

interface TeachingAssignment {
  class_id: string
  class_name: string
  is_class_teacher: boolean
  subjects: {
    subject_id: string
    subject_name: string
    subject_code: string | null
    is_class_teacher_access: boolean // true if accessible via class teacher role
  }[]
}

interface Assignment {
  id: string
  title: string
  description: string | null
  subject_id: string
  class_id: string
  teacher_id: string
  academic_session_id: string
  attachment_url: string | null
  attachment_name: string | null
  attachment_type: string | null
  due_date: string
  max_score: number
  status: string
  created_at: string
  subject_name?: string
  class_name?: string
}

interface Submission {
  id: string
  assignment_id: string
  student_id: string
  submission_text: string | null
  attachment_url: string | null
  attachment_name: string | null
  attachment_type: string | null
  submitted_at: string
  score: number | null
  graded_at: string | null
  graded_by: string | null
  feedback: string | null
  status: string
  student?: {
    id: string
    full_name: string
    email: string
    admission_number: string | null
  }
}

interface Session {
  id: string
  session_name: string
  term: string
  is_active: boolean
}

// Row shapes returned by the .select(...) calls in fetchTeacherData / fetchSubmissions
type ClassAssignmentRow = { id: string; class_id: string; is_class_teacher: boolean }
type SubjectAssignmentRow = { id: string; subject_id: string; class_id: string }
type ClassSubjectRow = { class_id: string; subject_id: string }
type SubmissionStudent = NonNullable<Submission["student"]>

export default function TeacherAssignmentsPage() {
  const [teachingAssignments, setTeachingAssignments] = useState<TeachingAssignment[]>([])
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [selectedClass, setSelectedClass] = useState<TeachingAssignment | null>(null)
  const [selectedSubject, setSelectedSubject] = useState<TeachingAssignment['subjects'][0] | null>(null)
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null)
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [currentSession, setCurrentSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingAssignments, setIsLoadingAssignments] = useState(false)
  const [isLoadingSubmissions, setIsLoadingSubmissions] = useState(false)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [isSubmissionsDialogOpen, setIsSubmissionsDialogOpen] = useState(false)
  const [isGradeDialogOpen, setIsGradeDialogOpen] = useState(false)
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  
  // Form states
  const [formTitle, setFormTitle] = useState("")
  const [formDescription, setFormDescription] = useState("")
  const [formDueDate, setFormDueDate] = useState("")
  const [formFile, setFormFile] = useState<File | null>(null)
  const [formSubjectId, setFormSubjectId] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  
  // Grade form states
  const [gradeValue, setGradeValue] = useState("")
  const [feedbackValue, setFeedbackValue] = useState("")
  const [isGrading, setIsGrading] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const supabase = createClient()

  useEffect(() => {
    fetchTeacherData()
    fetchCurrentSession()
  }, [])

  useEffect(() => {
    if (selectedClass && selectedClass.subjects.length > 0) {
      // Auto-select first subject
      const firstSubject = selectedClass.subjects[0]
      setSelectedSubject(firstSubject)
      setFormSubjectId(firstSubject.subject_id)
    } else {
      setSelectedSubject(null)
      setFormSubjectId("")
    }
  }, [selectedClass])

  useEffect(() => {
    if (selectedClass && selectedSubject) {
      fetchAssignments()
    }
  }, [selectedClass, selectedSubject])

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

  const fetchTeacherData = async () => {
    setIsLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      setIsLoading(false)
      return
    }

    // Map to collect all teaching assignments by class
    const classMap = new Map<string, TeachingAssignment>()

    // 1. Fetch teacher's class assignments (where they might be class teacher)
    const { data: classAssignments, error: classError } = await supabase
      .from("teacher_class_assignments")
      .select("id, class_id, is_class_teacher")
      .eq("teacher_id", user.id)

    if (classError) {
      console.error("[v0] Error fetching class assignments:", classError)
    }

    // Get class IDs for fetching class details
    const classIds = new Set<string>()
    if (classAssignments) {
      classAssignments.forEach((ca: ClassAssignmentRow) => classIds.add(ca.class_id))
    }

    // 2. Fetch teacher's subject assignments (subjects they teach)
    const { data: subjectAssignments, error: subjectError } = await supabase
      .from("teacher_subject_assignments")
      .select("id, subject_id, class_id")
      .eq("teacher_id", user.id)

    if (subjectError) {
      console.error("[v0] Error fetching subject assignments:", subjectError)
    }

    if (subjectAssignments) {
      subjectAssignments.forEach((sa: SubjectAssignmentRow) => classIds.add(sa.class_id))
    }

    if (classIds.size === 0) {
      setTeachingAssignments([])
      setIsLoading(false)
      return
    }

    // 3. Fetch class details
    const { data: classesData, error: classesError } = await supabase
      .from("classes")
      .select("id, class_name")
      .in("id", Array.from(classIds))

    if (classesError) {
      console.error("[v0] Error fetching classes:", classesError)
      setIsLoading(false)
      return
    }

    const classDetailsMap = new Map<string, ClassData>(classesData?.map((c: ClassData) => [c.id, c]) || [])

    // 4. For class teacher classes, fetch ALL subjects in those classes via class_subjects
    const classTeacherClassIds = classAssignments
      ?.filter((ca: ClassAssignmentRow) => ca.is_class_teacher)
      .map((ca: ClassAssignmentRow) => ca.class_id) || []

    let classSubjectsMap = new Map<string, { subject_id: string; subject_name: string; subject_code: string | null }[]>()

    if (classTeacherClassIds.length > 0) {
      const { data: classSubjects, error: csError } = await supabase
        .from("class_subjects")
        .select("class_id, subject_id")
        .in("class_id", classTeacherClassIds)

      if (csError) {
        console.error("[v0] Error fetching class_subjects:", csError)
      }

      if (classSubjects && classSubjects.length > 0) {
        // Fetch subject details
        const subjectIdsForClassTeacher = [...new Set(classSubjects.map((cs: ClassSubjectRow) => cs.subject_id))]
        const { data: subjectsData } = await supabase
          .from("subjects")
          .select("id, subject_name, subject_code")
          .in("id", subjectIdsForClassTeacher)

        const subjectDetailsMap = new Map<string, Subject>(subjectsData?.map((s: Subject) => [s.id, s]) || [])

        // Group by class
        classSubjects.forEach((cs: ClassSubjectRow) => {
          const subject = subjectDetailsMap.get(cs.subject_id)
          if (subject) {
            if (!classSubjectsMap.has(cs.class_id)) {
              classSubjectsMap.set(cs.class_id, [])
            }
            classSubjectsMap.get(cs.class_id)!.push({
              subject_id: subject.id,
              subject_name: subject.subject_name,
              subject_code: subject.subject_code
            })
          }
        })
      }
    }

    // 5. Fetch subject details for subject teacher assignments
    let subjectTeacherSubjectsMap = new Map<string, { subject_id: string; subject_name: string; subject_code: string | null; class_id: string }[]>()
    
    if (subjectAssignments && subjectAssignments.length > 0) {
      const subjectIds = [...new Set(subjectAssignments.map((sa: SubjectAssignmentRow) => sa.subject_id))]
      const { data: subjectsData } = await supabase
        .from("subjects")
        .select("id, subject_name, subject_code")
        .in("id", subjectIds)

      const subjectDetailsMap = new Map<string, Subject>(subjectsData?.map((s: Subject) => [s.id, s]) || [])

      subjectAssignments.forEach((sa: SubjectAssignmentRow) => {
        const subject = subjectDetailsMap.get(sa.subject_id)
        if (subject) {
          if (!subjectTeacherSubjectsMap.has(sa.class_id)) {
            subjectTeacherSubjectsMap.set(sa.class_id, [])
          }
          subjectTeacherSubjectsMap.get(sa.class_id)!.push({
            subject_id: subject.id,
            subject_name: subject.subject_name,
            subject_code: subject.subject_code,
            class_id: sa.class_id
          })
        }
      })
    }

    // 6. Build the final teaching assignments structure
    // For each class, combine class teacher subjects and subject teacher assignments
    classIds.forEach(classId => {
      const classDetails = classDetailsMap.get(classId)
      if (!classDetails) return

      const isClassTeacher = classAssignments?.some((ca: ClassAssignmentRow) => ca.class_id === classId && ca.is_class_teacher) || false
      
      const subjectsSet = new Map<string, TeachingAssignment['subjects'][0]>()

      // Add class teacher subjects (all subjects in class)
      if (isClassTeacher && classSubjectsMap.has(classId)) {
        classSubjectsMap.get(classId)!.forEach(s => {
          subjectsSet.set(s.subject_id, {
            subject_id: s.subject_id,
            subject_name: s.subject_name,
            subject_code: s.subject_code,
            is_class_teacher_access: true
          })
        })
      }

      // Add subject teacher subjects (might overlap or add new ones)
      if (subjectTeacherSubjectsMap.has(classId)) {
        subjectTeacherSubjectsMap.get(classId)!.forEach(s => {
          // If already added as class teacher access, keep that. Otherwise add as subject teacher.
          if (!subjectsSet.has(s.subject_id)) {
            subjectsSet.set(s.subject_id, {
              subject_id: s.subject_id,
              subject_name: s.subject_name,
              subject_code: s.subject_code,
              is_class_teacher_access: false
            })
          }
        })
      }

      if (subjectsSet.size > 0) {
        classMap.set(classId, {
          class_id: classId,
          class_name: classDetails.class_name,
          is_class_teacher: isClassTeacher,
          subjects: Array.from(subjectsSet.values()).sort((a, b) => a.subject_name.localeCompare(b.subject_name))
        })
      }
    })

    const finalAssignments = Array.from(classMap.values()).sort((a, b) => a.class_name.localeCompare(b.class_name))
    setTeachingAssignments(finalAssignments)
    
    if (finalAssignments.length > 0) {
      setSelectedClass(finalAssignments[0])
    }
    
    setIsLoading(false)
  }

  const fetchAssignments = async () => {
    if (!selectedSubject || !selectedClass) return
    
    setIsLoadingAssignments(true)
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      setIsLoadingAssignments(false)
      return
    }

    // For class teachers, show all assignments for the subject in this class
    // For subject teachers, show only their own assignments
    let query = supabase
      .from("assignments")
      .select("*")
      .eq("subject_id", selectedSubject.subject_id)
      .eq("class_id", selectedClass.class_id)
      .order("created_at", { ascending: false })

    if (!selectedClass.is_class_teacher) {
      query = query.eq("teacher_id", user.id)
    }

    const { data, error } = await query

    if (error) {
      console.error("[v0] Error fetching assignments:", error)
    } else {
      // Add subject and class names to assignments
      const enrichedAssignments = (data || []).map((a: Assignment) => ({
        ...a,
        subject_name: selectedSubject.subject_name,
        class_name: selectedClass.class_name
      }))
      setAssignments(enrichedAssignments)
    }
    setIsLoadingAssignments(false)
  }

  const fetchSubmissions = async (assignmentId: string) => {
    setIsLoadingSubmissions(true)
    
    const { data: submissionsData, error } = await supabase
      .from("assignment_submissions")
      .select("*")
      .eq("assignment_id", assignmentId)
      .order("submitted_at", { ascending: false })

    if (error) {
      console.error("[v0] Error fetching submissions:", error)
      setIsLoadingSubmissions(false)
      return
    }

    if (!submissionsData || submissionsData.length === 0) {
      setSubmissions([])
      setIsLoadingSubmissions(false)
      return
    }

    const studentIds = submissionsData.map((s: Submission) => s.student_id)
    const { data: studentsData } = await supabase
      .from("users")
      .select("id, full_name, email, admission_number")
      .in("id", studentIds)

    const studentMap = new Map<string, SubmissionStudent>(studentsData?.map((s: SubmissionStudent) => [s.id, s]) || [])
    
    const processedSubmissions: Submission[] = submissionsData.map((s: Submission) => ({
      ...s,
      student: studentMap.get(s.student_id)
    }))

    setSubmissions(processedSubmissions)
    setIsLoadingSubmissions(false)
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/gif",
        "image/webp",
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ]
      
      if (!allowedTypes.includes(file.type)) {
        alert("Invalid file type. Only images, PDF, DOC, and DOCX are allowed.")
        return
      }

      if (file.size > 10 * 1024 * 1024) {
        alert("File too large. Maximum size is 10MB.")
        return
      }

      setFormFile(file)
    }
  }

  const handleCreateAssignment = async () => {
    if (!formTitle.trim()) {
      alert("Please enter an assignment title")
      return
    }

    if (!formSubjectId) {
      alert("Please select a subject")
      return
    }

    if (!selectedClass) {
      alert("Please select a class first")
      return
    }

    setIsSubmitting(true)
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      setIsSubmitting(false)
      return
    }

    let fileUrl = null
    let fileName = null
    let fileType = null

    if (formFile) {
      const formData = new FormData()
      formData.append("file", formFile)
      formData.append("type", "assignment")

      try {
        const response = await fetch("/api/upload/assignment", {
          method: "POST",
          body: formData,
        })

        if (!response.ok) {
          const errorData = await response.json()
          throw new Error(errorData.error || "Upload failed")
        }

        const data = await response.json()
        fileUrl = data.url
        fileName = data.filename
        fileType = data.type
      } catch (error) {
        console.error("[v0] File upload error:", error)
        alert("Failed to upload file. Please try again.")
        setIsSubmitting(false)
        return
      }
    }

    if (!currentSession) {
      alert("No active academic session found. Please contact admin.")
      setIsSubmitting(false)
      return
    }

    const { error } = await supabase
      .from("assignments")
      .insert({
        title: formTitle,
        description: formDescription || null,
        subject_id: formSubjectId,
        class_id: selectedClass.class_id,
        teacher_id: user.id,
        academic_session_id: currentSession.id,
        attachment_url: fileUrl,
        attachment_name: fileName,
        attachment_type: fileType,
        due_date: formDueDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        status: "active",
      })

    if (error) {
      console.error("[v0] Error creating assignment:", error)
      alert("Failed to create assignment. Please try again.")
    } else {
      setIsCreateDialogOpen(false)
      resetForm()
      fetchAssignments()
    }
    setIsSubmitting(false)
  }

  const handleDeleteAssignment = async (assignment: Assignment) => {
    if (!confirm("Are you sure you want to delete this assignment? This will also delete all submissions.")) {
      return
    }

    const { error } = await supabase
      .from("assignments")
      .delete()
      .eq("id", assignment.id)

    if (error) {
      console.error("[v0] Error deleting assignment:", error)
      alert("Failed to delete assignment.")
    } else {
      if (assignment.attachment_url) {
        try {
          await fetch("/api/upload/assignment", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: assignment.attachment_url }),
          })
        } catch (e) {
          console.error("[v0] Error deleting file:", e)
        }
      }
      fetchAssignments()
    }
  }

  const handleGradeSubmission = async () => {
    if (!selectedSubmission) return

    setIsGrading(true)
    const { data: { user } } = await supabase.auth.getUser()
    
    const { error } = await supabase
      .from("assignment_submissions")
      .update({
        score: gradeValue ? parseFloat(gradeValue) : null,
        feedback: feedbackValue || null,
        status: "graded",
        graded_at: new Date().toISOString(),
        graded_by: user?.id || null,
      })
      .eq("id", selectedSubmission.id)

    if (error) {
      console.error("[v0] Error grading submission:", error)
      alert("Failed to save grade.")
    } else {
      setIsGradeDialogOpen(false)
      setGradeValue("")
      setFeedbackValue("")
      if (selectedAssignment) {
        fetchSubmissions(selectedAssignment.id)
      }
    }
    setIsGrading(false)
  }

  const resetForm = () => {
    setFormTitle("")
    setFormDescription("")
    setFormDueDate("")
    setFormFile(null)
    if (selectedSubject) {
      setFormSubjectId(selectedSubject.subject_id)
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const openSubmissionsDialog = (assignment: Assignment) => {
    setSelectedAssignment(assignment)
    setIsSubmissionsDialogOpen(true)
    fetchSubmissions(assignment.id)
  }

  const openGradeDialog = (submission: Submission) => {
    setSelectedSubmission(submission)
    setGradeValue(submission.score?.toString() || "")
    setFeedbackValue(submission.feedback || "")
    setIsGradeDialogOpen(true)
  }

  const getFileIcon = (fileType: string | null) => {
    if (!fileType) return <FileIcon className="h-5 w-5" />
    if (fileType.startsWith("image/")) return <ImageIcon className="h-5 w-5" />
    if (fileType.includes("pdf")) return <FileText className="h-5 w-5 text-red-500" />
    return <FileIcon className="h-5 w-5 text-blue-500" />
  }

  const getStatusBadge = (status: string, dueDate: string | null) => {
    const now = new Date()
    const due = dueDate ? new Date(dueDate) : null
    const isOverdue = due && due < now

    if (status === "closed") {
      return <Badge variant="secondary">Closed</Badge>
    }
    if (isOverdue) {
      return <Badge variant="destructive">Overdue</Badge>
    }
    return <Badge className="bg-green-600 hover:bg-green-700 text-white">Active</Badge>
  }

  const getSubmissionStatusBadge = (status: string) => {
    switch (status) {
      case "graded":
        return <Badge className="bg-green-600 hover:bg-green-700 text-white">Graded</Badge>
      case "submitted":
        return <Badge variant="secondary">Pending Review</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const filteredAssignments = assignments.filter(a =>
    a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (a.description && a.description.toLowerCase().includes(searchQuery.toLowerCase()))
  )

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (teachingAssignments.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Assignments</h2>
          <p className="text-muted-foreground">Create and manage assignments for your students</p>
        </div>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileCheck className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium text-foreground mb-2">No Classes or Subjects Assigned</h3>
            <p className="text-muted-foreground text-center max-w-md">
              You have not been assigned to any classes or subjects yet. Please contact the administrator to assign you to classes or subjects.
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
          <h2 className="text-2xl font-bold text-foreground">Assignments</h2>
          <p className="text-muted-foreground">
            Create and manage assignments for your students
            {currentSession && <span className="ml-2 text-primary">({currentSession.session_name} - {currentSession.term} Term)</span>}
          </p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={(open) => {
          setIsCreateDialogOpen(open)
          if (!open) resetForm()
        }}>
          <DialogTrigger asChild>
            <Button disabled={!selectedClass || selectedClass.subjects.length === 0}>
              <Plus className="mr-2 h-4 w-4" />
              Create Assignment
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create New Assignment</DialogTitle>
              <DialogDescription>
                Create an assignment for {selectedClass?.class_name}
                {selectedClass?.is_class_teacher && (
                  <Badge variant="outline" className="ml-2">
                    <GraduationCap className="h-3 w-3 mr-1" />
                    Class Teacher
                  </Badge>
                )}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              {/* Subject Selection */}
              {selectedClass && selectedClass.subjects.length > 1 && (
                <div className="space-y-2">
                  <Label htmlFor="subject">Subject *</Label>
                  <Select
                    value={formSubjectId}
                    onValueChange={setFormSubjectId}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a subject" />
                    </SelectTrigger>
                    <SelectContent>
                      {selectedClass.subjects.map((subject) => (
                        <SelectItem key={subject.subject_id} value={subject.subject_id}>
                          {subject.subject_name}
                          {subject.is_class_teacher_access && (
                            <span className="ml-2 text-xs text-muted-foreground">(Class Teacher)</span>
                          )}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Title */}
              <div className="space-y-2">
                <Label htmlFor="title">Assignment Title *</Label>
                <Input
                  id="title"
                  placeholder="Enter assignment title"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                />
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label htmlFor="description">Description / Instructions</Label>
                <Textarea
                  id="description"
                  placeholder="Enter detailed instructions for the assignment..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  rows={4}
                />
              </div>

              {/* Due Date */}
              <div className="space-y-2">
                <Label htmlFor="dueDate">Due Date (Optional)</Label>
                <Input
                  id="dueDate"
                  type="datetime-local"
                  value={formDueDate}
                  onChange={(e) => setFormDueDate(e.target.value)}
                />
              </div>

              {/* File Upload */}
              <div className="space-y-2">
                <Label>Attachment (Optional)</Label>
                <div className="border-2 border-dashed rounded-lg p-4">
                  {formFile ? (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {getFileIcon(formFile.type)}
                        <span className="text-sm">{formFile.name}</span>
                        <span className="text-xs text-muted-foreground">
                          ({(formFile.size / 1024 / 1024).toFixed(2)} MB)
                        </span>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setFormFile(null)
                          if (fileInputRef.current) fileInputRef.current.value = ""
                        }}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <div
                      className="flex flex-col items-center justify-center py-4 cursor-pointer"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="h-8 w-8 text-muted-foreground mb-2" />
                      <p className="text-sm text-muted-foreground">
                        Click to upload or drag and drop
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        PDF, DOC, DOCX, or Images (max 10MB)
                      </p>
                    </div>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.gif,.webp"
                    onChange={handleFileSelect}
                  />
                </div>
              </div>

              {/* Submit Button */}
              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreateAssignment} disabled={isSubmitting}>
                  {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Create Assignment
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Class Selection */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {teachingAssignments.map((ta) => (
          <Card
            key={ta.class_id}
            className={`cursor-pointer transition-all ${
              selectedClass?.class_id === ta.class_id
                ? "ring-2 ring-primary bg-primary/5"
                : "hover:bg-muted/50"
            }`}
            onClick={() => setSelectedClass(ta)}
          >
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${ta.is_class_teacher ? "bg-amber-500/10" : "bg-primary/10"}`}>
                  {ta.is_class_teacher ? (
                    <GraduationCap className="h-5 w-5 text-amber-600" />
                  ) : (
                    <BookOpen className="h-5 w-5 text-primary" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-foreground truncate">{ta.class_name}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    {ta.is_class_teacher && (
                      <Badge variant="outline" className="text-xs border-amber-500 text-amber-600">
                        Class Teacher
                      </Badge>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {ta.subjects.length} subject{ta.subjects.length !== 1 ? "s" : ""}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Subject Selection for Selected Class */}
      {selectedClass && selectedClass.subjects.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Select Subject</CardTitle>
            <CardDescription>
              Choose a subject in {selectedClass.class_name} to view or create assignments
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {selectedClass.subjects.map((subject) => (
                <Button
                  key={subject.subject_id}
                  variant={selectedSubject?.subject_id === subject.subject_id ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setSelectedSubject(subject)
                    setFormSubjectId(subject.subject_id)
                  }}
                  className="flex items-center gap-2"
                >
                  <BookOpen className="h-4 w-4" />
                  {subject.subject_name}
                  {subject.is_class_teacher_access && (
                    <Badge variant="secondary" className="text-xs ml-1">CT</Badge>
                  )}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* No Subjects Message */}
      {selectedClass && selectedClass.subjects.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <BookOpen className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium text-foreground mb-2">No Subjects Available</h3>
            <p className="text-muted-foreground text-center max-w-md">
              There are no subjects assigned to this class yet. Please contact the administrator to add subjects to this class.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Assignments List */}
      {selectedSubject && (
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <CardTitle>
                  {selectedSubject.subject_name} Assignments
                </CardTitle>
                <CardDescription>
                  {selectedClass?.class_name} - {filteredAssignments.length} assignment{filteredAssignments.length !== 1 ? "s" : ""}
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search assignments..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isLoadingAssignments ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : filteredAssignments.length === 0 ? (
              <div className="text-center py-12">
                <FileCheck className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium text-foreground mb-2">
                  {searchQuery ? "No assignments match your search" : "No assignments yet"}
                </h3>
                <p className="text-muted-foreground mb-4">
                  {searchQuery
                    ? "Try adjusting your search criteria"
                    : "Create your first assignment for this subject"}
                </p>
                {!searchQuery && (
                  <Button onClick={() => setIsCreateDialogOpen(true)}>
                    <Plus className="mr-2 h-4 w-4" />
                    Create Assignment
                  </Button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead>Due Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Attachment</TableHead>
                      <TableHead>Submissions</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAssignments.map((assignment) => (
                      <TableRow key={assignment.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{assignment.title}</p>
                            {assignment.description && (
                              <p className="text-sm text-muted-foreground line-clamp-1">
                                {assignment.description}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {assignment.due_date ? (
                            <div className="flex items-center gap-1 text-sm">
                              <Calendar className="h-4 w-4" />
                              {new Date(assignment.due_date).toLocaleDateString()}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">No due date</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(assignment.status, assignment.due_date)}
                        </TableCell>
                        <TableCell>
                          {assignment.attachment_url ? (
                            <a
                              href={assignment.attachment_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-primary hover:underline"
                            >
                              {getFileIcon(assignment.attachment_type)}
                              <span className="text-sm truncate max-w-[100px]">
                                {assignment.attachment_name}
                              </span>
                            </a>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openSubmissionsDialog(assignment)}
                            className="flex items-center gap-1"
                          >
                            <Users className="h-4 w-4" />
                            View
                          </Button>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteAssignment(assignment)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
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

      {/* Submissions Dialog */}
      <Dialog open={isSubmissionsDialogOpen} onOpenChange={setIsSubmissionsDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Submissions for &quot;{selectedAssignment?.title}&quot;
            </DialogTitle>
            <DialogDescription>
              {selectedAssignment?.class_name} - {selectedAssignment?.subject_name}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            {isLoadingSubmissions ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : submissions.length === 0 ? (
              <div className="text-center py-12">
                <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium text-foreground mb-2">No submissions yet</h3>
                <p className="text-muted-foreground">
                  Students have not submitted their work for this assignment yet.
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Submitted At</TableHead>
                    <TableHead>Response</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Grade</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {submissions.map((submission) => (
                    <TableRow key={submission.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{submission.student?.full_name || "Unknown"}</p>
                          <p className="text-sm text-muted-foreground">
                            {submission.student?.admission_number || submission.student?.email}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {new Date(submission.submitted_at).toLocaleDateString()}
                          <br />
                          <span className="text-muted-foreground">
                            {new Date(submission.submitted_at).toLocaleTimeString()}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          {submission.submission_text && (
                            <span className="text-sm line-clamp-2">{submission.submission_text}</span>
                          )}
                          {submission.attachment_url && (
                            <a
                              href={submission.attachment_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-primary hover:underline text-sm"
                            >
                              {getFileIcon(submission.attachment_type)}
                              {submission.attachment_name || "Attachment"}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {getSubmissionStatusBadge(submission.status)}
                      </TableCell>
                      <TableCell>
                        {submission.score !== null ? (
                          <span className="font-medium">{submission.score}%</span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openGradeDialog(submission)}
                        >
                          {submission.status === "graded" ? "Edit Grade" : "Grade"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Grade Dialog */}
      <Dialog open={isGradeDialogOpen} onOpenChange={setIsGradeDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Grade Submission</DialogTitle>
            <DialogDescription>
              Student: {selectedSubmission?.student?.full_name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {selectedSubmission?.submission_text && (
              <div className="space-y-2">
                <Label>Student&apos;s Response</Label>
                <div className="p-3 bg-muted rounded-md text-sm">
                  {selectedSubmission.submission_text}
                </div>
              </div>
            )}
            {selectedSubmission?.attachment_url && (
              <div className="space-y-2">
                <Label>Attached File</Label>
                <a
                  href={selectedSubmission.attachment_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 p-3 bg-muted rounded-md text-primary hover:underline"
                >
                  {getFileIcon(selectedSubmission.attachment_type)}
                  {selectedSubmission.attachment_name || "View Attachment"}
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="grade">Grade (0-100)</Label>
              <Input
                id="grade"
                type="number"
                min="0"
                max="100"
                placeholder="Enter grade"
                value={gradeValue}
                onChange={(e) => setGradeValue(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="feedback">Feedback (Optional)</Label>
              <Textarea
                id="feedback"
                placeholder="Enter feedback for the student..."
                value={feedbackValue}
                onChange={(e) => setFeedbackValue(e.target.value)}
                rows={3}
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setIsGradeDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleGradeSubmission} disabled={isGrading}>
                {isGrading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Grade
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
