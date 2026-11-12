"use client"

import { useEffect, useState, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  FileCheck,
  Clock,
  CheckCircle,
  AlertCircle,
  FileText,
  Upload,
  Loader2,
  X,
  FileIcon,
  ImageIcon,
  ExternalLink,
  Calendar,
  User,
  BookOpen,
} from "lucide-react"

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
  teacher_name?: string
  submission?: Submission | null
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
}

export default function StudentAssignmentsPage() {
  const [loading, setLoading] = useState(true)
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null)
  const [isSubmitDialogOpen, setIsSubmitDialogOpen] = useState(false)
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false)
  const [submissionText, setSubmissionText] = useState("")
  const [submissionFile, setSubmissionFile] = useState<File | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const supabase = createClient()

  useEffect(() => {
    fetchAssignments()
  }, [])

  const fetchAssignments = async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      setLoading(false)
      return
    }

    // The users table id matches auth.users id directly
    const studentId = user.id

    // Try to get student's class enrollment from student_enrollments_v2 table first
    let enrollment: { class_id: string; session_id?: string } | null = null
    
    const { data: newEnrollment } = await supabase
      .from("student_enrollments_v2")
      .select("class_id, session_id")
      .eq("student_id", studentId)
      .single()

    if (newEnrollment) {
      enrollment = newEnrollment
    } else {
      // Fall back to old student_enrollments table
      const { data: oldEnrollment } = await supabase
        .from("student_enrollments")
        .select("class_id, academic_session_id")
        .eq("student_id", studentId)
        .eq("status", "active")
        .single()
      
      if (oldEnrollment) {
        enrollment = { 
          class_id: oldEnrollment.class_id, 
          session_id: oldEnrollment.academic_session_id 
        }
      }
    }

    if (!enrollment) {
      setAssignments([])
      setLoading(false)
      return
    }

    // Get assignments for the student's class
    const { data: assignmentsData, error } = await supabase
      .from("assignments")
      .select("*")
      .eq("class_id", enrollment.class_id)
      .order("due_date", { ascending: true })

    if (error) {
      setLoading(false)
      return
    }

    if (!assignmentsData || assignmentsData.length === 0) {
      setAssignments([])
      setLoading(false)
      return
    }

    // Get subject and teacher info
    const subjectIds = [...new Set(assignmentsData.map((a: Assignment) => a.subject_id))]
    const teacherIds = [...new Set(assignmentsData.map((a: Assignment) => a.teacher_id))]
    const assignmentIds = assignmentsData.map((a: Assignment) => a.id)

    const [subjectsResult, teachersResult, submissionsResult] = await Promise.all([
      supabase.from("subjects").select("id, subject_name").in("id", subjectIds),
      supabase.from("users").select("id, full_name").in("id", teacherIds),
      supabase.from("assignment_submissions").select("*").eq("student_id", studentId).in("assignment_id", assignmentIds)
    ])

    const subjectMap = new Map<string, string>(subjectsResult.data?.map((s: { id: string; subject_name: string }) => [s.id, s.subject_name]) || [])
    const teacherMap = new Map<string, string>(teachersResult.data?.map((t: { id: string; full_name: string }) => [t.id, t.full_name]) || [])
    const submissionMap = new Map<string, Submission>(submissionsResult.data?.map((s: Submission) => [s.assignment_id, s]) || [])

    const processedAssignments: Assignment[] = assignmentsData.map((a: Assignment) => ({
      ...a,
      subject_name: subjectMap.get(a.subject_id) || "Unknown Subject",
      teacher_name: teacherMap.get(a.teacher_id) || "Unknown Teacher",
      submission: submissionMap.get(a.id) || null,
    }))

    setAssignments(processedAssignments)
    setLoading(false)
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

      setSubmissionFile(file)
    }
  }

  const handleSubmitAssignment = async () => {
    if (!selectedAssignment) return
    if (!submissionText.trim() && !submissionFile) {
      alert("Please enter text or upload a file for your submission")
      return
    }

    setIsSubmitting(true)
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      setIsSubmitting(false)
      return
    }

    // The users table id matches auth.users id directly
    const studentId = user.id

    let fileUrl = null
    let fileName = null
    let fileType = null

    if (submissionFile) {
      const formData = new FormData()
      formData.append("file", submissionFile)
      formData.append("type", "submission")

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
        console.error("File upload error:", error)
        alert("Failed to upload file. Please try again.")
        setIsSubmitting(false)
        return
      }
    }

    const payload = {
      assignment_id: selectedAssignment.id,
      student_id: studentId,
      submission_text: submissionText || null,
      attachment_url: fileUrl,
      attachment_name: fileName,
      attachment_type: fileType,
      status: "submitted",
    }

    console.log("[v0] Submitting assignment with payload:", payload)

    const { error } = await supabase
      .from("assignment_submissions")
      .insert(payload)

    if (error) {
      console.error("[v0] Error submitting assignment:", error)
      console.error("[v0] Error details:", {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      })
      if (error.code === "23505") {
        alert("You have already submitted this assignment.")
      } else {
        alert(`Failed to submit assignment: ${error.message}`)
      }
    } else {
      setIsSubmitDialogOpen(false)
      resetForm()
      fetchAssignments()
    }
    setIsSubmitting(false)
  }

  const resetForm = () => {
    setSubmissionText("")
    setSubmissionFile(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const openSubmitDialog = (assignment: Assignment) => {
    setSelectedAssignment(assignment)
    setIsSubmitDialogOpen(true)
  }

  const openViewDialog = (assignment: Assignment) => {
    setSelectedAssignment(assignment)
    setIsViewDialogOpen(true)
  }

  const getFileIcon = (fileType: string | null) => {
    if (!fileType) return <FileIcon className="h-5 w-5" />
    if (fileType.startsWith("image/")) return <ImageIcon className="h-5 w-5" />
    if (fileType.includes("pdf")) return <FileText className="h-5 w-5 text-red-500" />
    return <FileIcon className="h-5 w-5 text-blue-500" />
  }

  const getAssignmentStatus = (assignment: Assignment) => {
    if (assignment.submission) {
      return assignment.submission.status === "graded" ? "graded" : "submitted"
    }
    if (assignment.due_date) {
      const now = new Date()
      const due = new Date(assignment.due_date)
      if (due < now) return "overdue"
    }
    return "pending"
  }

  const pendingAssignments = assignments.filter(a => getAssignmentStatus(a) === "pending")
  const submittedAssignments = assignments.filter(a => getAssignmentStatus(a) === "submitted")
  const gradedAssignments = assignments.filter(a => getAssignmentStatus(a) === "graded")
  const overdueAssignments = assignments.filter(a => getAssignmentStatus(a) === "overdue")

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">Pending</Badge>
      case "submitted":
        return <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400">Submitted</Badge>
      case "graded":
        return <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">Graded</Badge>
      case "overdue":
        return <Badge className="bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">Overdue</Badge>
      default:
        return null
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "pending":
        return <Clock className="h-5 w-5 text-yellow-600" />
      case "submitted":
        return <Upload className="h-5 w-5 text-blue-600" />
      case "graded":
        return <CheckCircle className="h-5 w-5 text-green-600" />
      case "overdue":
        return <AlertCircle className="h-5 w-5 text-red-600" />
      default:
        return null
    }
  }

  const AssignmentCard = ({ assignment }: { assignment: Assignment }) => {
    const status = getAssignmentStatus(assignment)

    return (
      <div className="p-4 rounded-lg border bg-background hover:bg-muted/50 transition-colors">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            {getStatusIcon(status)}
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-foreground truncate">{assignment.title}</h3>
              <div className="flex items-center gap-2 mt-1">
                <BookOpen className="h-3 w-3 text-primary" />
                <p className="text-sm text-primary">{assignment.subject_name}</p>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <User className="h-3 w-3 text-muted-foreground" />
                <p className="text-xs text-muted-foreground">By {assignment.teacher_name}</p>
              </div>
              {assignment.description && (
                <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{assignment.description}</p>
              )}
              {assignment.attachment_url && (
                <a
                  href={assignment.attachment_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 mt-2 text-sm text-primary hover:underline"
                >
                  {getFileIcon(assignment.attachment_type)}
                  <span>{assignment.attachment_name || "View Attachment"}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
          <div className="text-right shrink-0">
            {getStatusBadge(status)}
            {assignment.due_date && (
              <div className="flex items-center gap-1 justify-end mt-2 text-xs text-muted-foreground">
                <Calendar className="h-3 w-3" />
                <span>Due: {new Date(assignment.due_date).toLocaleDateString()}</span>
              </div>
            )}
            {assignment.submission?.score !== null && assignment.submission?.score !== undefined && (
              <p className="text-sm font-medium text-foreground mt-1">
                Grade: {assignment.submission.score}
              </p>
            )}
          </div>
        </div>
        <div className="mt-4 pt-4 border-t flex gap-2">
          {status === "pending" && (
            <Button size="sm" className="flex-1" onClick={() => openSubmitDialog(assignment)}>
              <Upload className="h-4 w-4 mr-2" />
              Submit Assignment
            </Button>
          )}
          {status === "overdue" && (
            <Button size="sm" variant="outline" className="flex-1" onClick={() => openSubmitDialog(assignment)}>
              <Upload className="h-4 w-4 mr-2" />
              Submit Late
            </Button>
          )}
          {(status === "submitted" || status === "graded") && (
            <Button size="sm" variant="outline" className="flex-1" onClick={() => openViewDialog(assignment)}>
              <FileText className="h-4 w-4 mr-2" />
              View Submission
            </Button>
          )}
        </div>
      </div>
    )
  }

  if (loading) {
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
          <h1 className="text-2xl font-bold text-foreground">My Assignments</h1>
          <p className="text-muted-foreground">View and submit your assignments</p>
        </div>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center py-12">
              <AlertCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground mb-2">You are not currently enrolled in any class.</p>
              <p className="text-sm text-muted-foreground">Please contact your school administrator to enroll in a class.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">My Assignments</h1>
        <p className="text-muted-foreground">View and submit your assignments</p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pending
            </CardTitle>
            <Clock className="h-4 w-4 text-yellow-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{pendingAssignments.length}</div>
            <p className="text-xs text-muted-foreground mt-1">To be submitted</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Submitted
            </CardTitle>
            <Upload className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{submittedAssignments.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Awaiting grading</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Graded
            </CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{gradedAssignments.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Completed</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Overdue
            </CardTitle>
            <AlertCircle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{overdueAssignments.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Past deadline</p>
          </CardContent>
        </Card>
      </div>

      {/* Assignments Tabs */}
      <Card>
        <CardHeader>
          <CardTitle>All Assignments</CardTitle>
          <CardDescription>Manage your coursework submissions</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="pending" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="pending">
                Pending ({pendingAssignments.length})
              </TabsTrigger>
              <TabsTrigger value="submitted">
                Submitted ({submittedAssignments.length})
              </TabsTrigger>
              <TabsTrigger value="graded">
                Graded ({gradedAssignments.length})
              </TabsTrigger>
              <TabsTrigger value="overdue">
                Overdue ({overdueAssignments.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="pending" className="mt-4 space-y-4">
              {pendingAssignments.length > 0 ? (
                pendingAssignments.map(assignment => (
                  <AssignmentCard key={assignment.id} assignment={assignment} />
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <FileCheck className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No pending assignments</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="submitted" className="mt-4 space-y-4">
              {submittedAssignments.length > 0 ? (
                submittedAssignments.map(assignment => (
                  <AssignmentCard key={assignment.id} assignment={assignment} />
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No submitted assignments awaiting grading</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="graded" className="mt-4 space-y-4">
              {gradedAssignments.length > 0 ? (
                gradedAssignments.map(assignment => (
                  <AssignmentCard key={assignment.id} assignment={assignment} />
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No graded assignments yet</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="overdue" className="mt-4 space-y-4">
              {overdueAssignments.length > 0 ? (
                overdueAssignments.map(assignment => (
                  <AssignmentCard key={assignment.id} assignment={assignment} />
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <CheckCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Great! No overdue assignments</p>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Submit Dialog */}
      <Dialog open={isSubmitDialogOpen} onOpenChange={(open) => {
        setIsSubmitDialogOpen(open)
        if (!open) resetForm()
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Submit Assignment</DialogTitle>
            <DialogDescription>
              {selectedAssignment?.title}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {selectedAssignment?.description && (
              <div className="p-4 bg-muted rounded-lg">
                <h4 className="font-medium mb-2">Instructions</h4>
                <p className="text-sm text-muted-foreground">{selectedAssignment.description}</p>
              </div>
            )}

            {selectedAssignment?.attachment_url && (
              <div className="space-y-2">
                <Label>Assignment File</Label>
                <a
                  href={selectedAssignment.attachment_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 p-3 bg-muted rounded-lg hover:bg-muted/80 transition-colors"
                >
                  {getFileIcon(selectedAssignment.attachment_type)}
                  <span className="text-sm text-primary hover:underline">
                    {selectedAssignment.attachment_name || "Download Assignment"}
                  </span>
                  <ExternalLink className="h-4 w-4 ml-auto" />
                </a>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="submissionText">Your Response</Label>
              <Textarea
                id="submissionText"
                placeholder="Enter your response or answer here..."
                value={submissionText}
                onChange={(e) => setSubmissionText(e.target.value)}
                rows={4}
              />
            </div>

            <div className="space-y-2">
              <Label>Upload File (Optional)</Label>
              <div className="border-2 border-dashed rounded-lg p-6 text-center">
                {submissionFile ? (
                  <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                    <div className="flex items-center gap-3">
                      {getFileIcon(submissionFile.type)}
                      <div className="text-left">
                        <p className="font-medium text-sm">{submissionFile.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {(submissionFile.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setSubmissionFile(null)
                        if (fileInputRef.current) fileInputRef.current.value = ""
                      }}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <>
                    <Upload className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground mb-2">
                      Upload PDF, DOC, DOCX, or Image files
                    </p>
                    <p className="text-xs text-muted-foreground mb-3">
                      Maximum file size: 10MB
                    </p>
                    <Button
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Select File
                    </Button>
                  </>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,.doc,.docx,image/*"
                  onChange={handleFileSelect}
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <Button
                variant="outline"
                onClick={() => {
                  setIsSubmitDialogOpen(false)
                  resetForm()
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSubmitAssignment}
                disabled={isSubmitting || (!submissionText.trim() && !submissionFile)}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <Upload className="mr-2 h-4 w-4" />
                    Submit
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Submission Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Your Submission</DialogTitle>
            <DialogDescription>
              {selectedAssignment?.title}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {selectedAssignment?.submission && (
              <>
                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <span className="text-sm text-muted-foreground">Status</span>
                  {getStatusBadge(selectedAssignment.submission.status)}
                </div>

                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <span className="text-sm text-muted-foreground">Submitted</span>
                  <span className="text-sm">
                    {new Date(selectedAssignment.submission.submitted_at).toLocaleString()}
                  </span>
                </div>

                {selectedAssignment.submission.submission_text && (
                  <div className="space-y-2">
                    <Label>Your Response</Label>
                    <div className="p-3 bg-muted rounded-lg text-sm">
                      {selectedAssignment.submission.submission_text}
                    </div>
                  </div>
                )}

                {selectedAssignment.submission.attachment_url && (
                  <div className="space-y-2">
                    <Label>Submitted File</Label>
                    <a
                      href={selectedAssignment.submission.attachment_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 p-3 bg-muted rounded-lg hover:bg-muted/80 transition-colors"
                    >
                      {getFileIcon(selectedAssignment.submission.attachment_type)}
                      <span className="text-sm text-primary hover:underline">
                        {selectedAssignment.submission.attachment_name || "View File"}
                      </span>
                      <ExternalLink className="h-4 w-4 ml-auto" />
                    </a>
                  </div>
                )}

                {selectedAssignment.submission.score !== null && (
                  <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium text-green-800 dark:text-green-400">Grade</span>
                      <span className="text-2xl font-bold text-green-800 dark:text-green-400">
                        {selectedAssignment.submission.score}
                      </span>
                    </div>
                    {selectedAssignment.submission.feedback && (
                      <div className="mt-3 pt-3 border-t border-green-200 dark:border-green-800">
                        <span className="text-sm font-medium text-green-800 dark:text-green-400">Feedback</span>
                        <p className="text-sm text-green-700 dark:text-green-300 mt-1">
                          {selectedAssignment.submission.feedback}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
