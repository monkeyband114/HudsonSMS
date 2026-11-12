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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { 
  Loader2,
  Search,
  Users,
  GraduationCap,
  ChevronRight,
  Calendar,
  CheckCircle2,
  XCircle,
  Save,
  ChevronLeft,
  ChevronRightIcon
} from "lucide-react"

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
  account_status: string
}

interface Enrollment {
  id: string
  student_id: string
  class_id: string
  session_id: string
  students: Student
}

interface AttendanceRecord {
  id?: string
  student_id: string
  class_id: string
  session_id: string
  date: string
  morning_status: "present" | "absent" | null
  afternoon_status: "present" | "absent" | null
  remarks: string | null
  marked_by?: string
}

interface Session {
  id: string
  session_name: string
  term: string
  is_active: boolean
}

type AttendanceStatus = "present" | "absent"

export default function TeacherAttendancePage() {
  const [assignedClasses, setAssignedClasses] = useState<ClassData[]>([])
  const [selectedClass, setSelectedClass] = useState<ClassData | null>(null)
  const [enrolledStudents, setEnrolledStudents] = useState<Enrollment[]>([])
  const [currentSession, setCurrentSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingStudents, setIsLoadingStudents] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split("T")[0])
  const [attendanceRecords, setAttendanceRecords] = useState<Record<string, AttendanceRecord>>({})
  const [existingAttendance, setExistingAttendance] = useState<AttendanceRecord[]>([])
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)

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
    if (selectedClass && selectedDate) {
      fetchAttendanceForDate()
    }
  }, [selectedClass, selectedDate])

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
      const response = await fetch(
        `/api/teacher/class-enrollments?classId=${selectedClass.id}&sessionId=${currentSession.id}`
      )
      if (!response.ok) {
        console.error("[v0] Error fetching enrollments, status:", response.status)
        setEnrolledStudents([])
        setIsLoadingStudents(false)
        return
      }
      const { enrollments } = await response.json()
      setEnrolledStudents(enrollments || [])
    } catch (error) {
      console.error("[v0] Error fetching enrolled students:", error)
      setEnrolledStudents([])
    }

    setIsLoadingStudents(false)
  }

  const fetchAttendanceForDate = async () => {
    if (!selectedClass || !selectedDate || !currentSession) return

    const { data, error } = await supabase
      .from("attendance")
      .select("*")
      .eq("class_id", selectedClass.id)
      .eq("date", selectedDate)
      .eq("session_id", currentSession.id)

    if (error) {
      console.error("Error fetching attendance:", error)
    } else {
      setExistingAttendance(data || [])
      // Initialize attendance records from existing data
      const records: Record<string, AttendanceRecord> = {}
      ;(data || []).forEach((record: AttendanceRecord) => {
        records[record.student_id] = record
      })
      setAttendanceRecords(records)
      setHasUnsavedChanges(false)
    }
  }

  const handleStatusChange = (studentId: string, period: "morning" | "afternoon", status: AttendanceStatus) => {
    setAttendanceRecords(prev => {
      const current = prev[studentId]
      const currentStatus = period === "morning" ? current?.morning_status : current?.afternoon_status
      
      // Toggle: if already marked with this status, clear it; otherwise set the new status
      const newStatus = currentStatus === status ? null : status
      
      return {
        ...prev,
        [studentId]: {
          ...prev[studentId],
          student_id: studentId,
          class_id: selectedClass?.id || "",
          session_id: currentSession?.id || "",
          date: selectedDate,
          morning_status: period === "morning" ? newStatus : (prev[studentId]?.morning_status || null),
          afternoon_status: period === "afternoon" ? newStatus : (prev[studentId]?.afternoon_status || null),
          remarks: prev[studentId]?.remarks || null
        }
      }
    })
    setHasUnsavedChanges(true)
  }

  const handleRemarksChange = (studentId: string, remarks: string) => {
    setAttendanceRecords(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        student_id: studentId,
        class_id: selectedClass?.id || "",
        session_id: currentSession?.id || "",
        date: selectedDate,
        morning_status: prev[studentId]?.morning_status || null,
        afternoon_status: prev[studentId]?.afternoon_status || null,
        remarks: remarks || null
      }
    }))
    setHasUnsavedChanges(true)
  }

  const handleMarkAllPresent = (period: "morning" | "afternoon" | "both") => {
    const newRecords: Record<string, AttendanceRecord> = { ...attendanceRecords }
    enrolledStudents.forEach(enrollment => {
      newRecords[enrollment.student_id] = {
        ...newRecords[enrollment.student_id],
        student_id: enrollment.student_id,
        class_id: selectedClass?.id || "",
        session_id: currentSession?.id || "",
        date: selectedDate,
        morning_status: (period === "morning" || period === "both") ? "present" : (newRecords[enrollment.student_id]?.morning_status || null),
        afternoon_status: (period === "afternoon" || period === "both") ? "present" : (newRecords[enrollment.student_id]?.afternoon_status || null),
        remarks: newRecords[enrollment.student_id]?.remarks || null
      }
    })
    setAttendanceRecords(newRecords)
    setHasUnsavedChanges(true)
  }

  const handleMarkAllAbsent = (period: "morning" | "afternoon" | "both") => {
    const newRecords: Record<string, AttendanceRecord> = { ...attendanceRecords }
    enrolledStudents.forEach(enrollment => {
      newRecords[enrollment.student_id] = {
        ...newRecords[enrollment.student_id],
        student_id: enrollment.student_id,
        class_id: selectedClass?.id || "",
        session_id: currentSession?.id || "",
        date: selectedDate,
        morning_status: (period === "morning" || period === "both") ? "absent" : (newRecords[enrollment.student_id]?.morning_status || null),
        afternoon_status: (period === "afternoon" || period === "both") ? "absent" : (newRecords[enrollment.student_id]?.afternoon_status || null),
        remarks: newRecords[enrollment.student_id]?.remarks || null
      }
    })
    setAttendanceRecords(newRecords)
    setHasUnsavedChanges(true)
  }

  const handleSaveAttendance = async () => {
    if (!selectedClass || !selectedDate) return

    setIsSaving(true)
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      alert("You must be logged in to save attendance")
      setIsSaving(false)
      return
    }

    // Prepare records for upsert
    const recordsToSave = Object.values(attendanceRecords).map(record => ({
      student_id: record.student_id,
      class_id: record.class_id,
      session_id: record.session_id,
      date: record.date,
      morning_status: record.morning_status,
      afternoon_status: record.afternoon_status,
      remarks: record.remarks,
      marked_by: user.id
    }))

    if (recordsToSave.length === 0) {
      alert("No attendance records to save.")
      setIsSaving(false)
      return
    }

    // Use upsert to handle both insert and update
    const { error } = await supabase
      .from("attendance")
      .upsert(recordsToSave, {
        onConflict: "student_id,class_id,date,session_id"
      })

    if (error) {
      console.error("[v0] Error saving attendance:", error)
      alert(`Failed to save attendance: ${error.message}`)
    } else {
      setHasUnsavedChanges(false)
      await fetchAttendanceForDate()
      alert("Attendance saved successfully!")
    }
    setIsSaving(false)
  }

  const handleDateChange = (days: number) => {
    const currentDate = new Date(selectedDate)
    currentDate.setDate(currentDate.getDate() + days)
    setSelectedDate(currentDate.toISOString().split("T")[0])
  }

  const getStatusBadge = (status: AttendanceStatus | null | undefined) => {
    switch (status) {
      case "present":
        return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Present</Badge>
      case "absent":
        return <Badge className="bg-red-100 text-red-800 hover:bg-red-100">Absent</Badge>
      default:
        return <Badge variant="outline">Not Marked</Badge>
    }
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

  // Calculate attendance stats for the selected date
  const stats = {
    total: enrolledStudents.length,
    morningPresent: Object.values(attendanceRecords).filter(r => r.morning_status === "present").length,
    morningAbsent: Object.values(attendanceRecords).filter(r => r.morning_status === "absent").length,
    morningUnmarked: enrolledStudents.length - Object.values(attendanceRecords).filter(r => r.morning_status !== null).length,
    afternoonPresent: Object.values(attendanceRecords).filter(r => r.afternoon_status === "present").length,
    afternoonAbsent: Object.values(attendanceRecords).filter(r => r.afternoon_status === "absent").length,
    afternoonUnmarked: enrolledStudents.length - Object.values(attendanceRecords).filter(r => r.afternoon_status !== null).length,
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
          <h2 className="text-2xl font-bold text-foreground">Attendance</h2>
          <p className="text-muted-foreground">Mark attendance for students in your classes</p>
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
          <h2 className="text-2xl font-bold text-foreground">Attendance</h2>
          <p className="text-muted-foreground">
            Mark attendance for students in your classes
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

      {/* Attendance Section */}
      {selectedClass && (
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Attendance for {selectedClass.class_name}
                </CardTitle>
                <CardDescription>
                  {enrolledStudents.length} student{enrolledStudents.length !== 1 ? "s" : ""} enrolled
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => handleDateChange(-1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-auto"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => handleDateChange(1)}
                  disabled={selectedDate >= new Date().toISOString().split("T")[0]}
                >
                  <ChevronRightIcon className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Stats Summary */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Morning Stats */}
                <div className="p-4 rounded-lg border bg-amber-50/50 dark:bg-amber-950/20">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="h-3 w-3 rounded-full bg-amber-500" />
                    <h4 className="font-semibold text-sm">Morning Session</h4>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="p-2 rounded bg-green-100 dark:bg-green-900/30 text-center">
                      <p className="text-xs text-green-800 dark:text-green-300">Present</p>
                      <p className="text-lg font-bold text-green-800 dark:text-green-300">{stats.morningPresent}</p>
                    </div>
                    <div className="p-2 rounded bg-red-100 dark:bg-red-900/30 text-center">
                      <p className="text-xs text-red-800 dark:text-red-300">Absent</p>
                      <p className="text-lg font-bold text-red-800 dark:text-red-300">{stats.morningAbsent}</p>
                    </div>
                    <div className="p-2 rounded bg-muted text-center">
                      <p className="text-xs text-muted-foreground">Unmarked</p>
                      <p className="text-lg font-bold text-muted-foreground">{stats.morningUnmarked}</p>
                    </div>
                  </div>
                </div>

                {/* Afternoon Stats */}
                <div className="p-4 rounded-lg border bg-blue-50/50 dark:bg-blue-950/20">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="h-3 w-3 rounded-full bg-blue-500" />
                    <h4 className="font-semibold text-sm">Afternoon Session</h4>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="p-2 rounded bg-green-100 dark:bg-green-900/30 text-center">
                      <p className="text-xs text-green-800 dark:text-green-300">Present</p>
                      <p className="text-lg font-bold text-green-800 dark:text-green-300">{stats.afternoonPresent}</p>
                    </div>
                    <div className="p-2 rounded bg-red-100 dark:bg-red-900/30 text-center">
                      <p className="text-xs text-red-800 dark:text-red-300">Absent</p>
                      <p className="text-lg font-bold text-red-800 dark:text-red-300">{stats.afternoonAbsent}</p>
                    </div>
                    <div className="p-2 rounded bg-muted text-center">
                      <p className="text-xs text-muted-foreground">Unmarked</p>
                      <p className="text-lg font-bold text-muted-foreground">{stats.afternoonUnmarked}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Total Students */}
              <div className="flex items-center justify-center">
                <div className="px-4 py-2 rounded-full bg-muted/50 text-sm">
                  Total Students: <span className="font-bold">{stats.total}</span>
                </div>
              </div>
            </div>

            {/* Quick Actions & Search */}
            <div className="flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="relative max-w-sm w-full">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search students..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Select onValueChange={(value) => handleMarkAllPresent(value as "morning" | "afternoon" | "both")}>
                    <SelectTrigger className="w-[160px] h-9 text-sm">
                      <CheckCircle2 className="mr-1 h-4 w-4 text-green-600" />
                      <SelectValue placeholder="Mark Present" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="morning">Morning Only</SelectItem>
                      <SelectItem value="afternoon">Afternoon Only</SelectItem>
                      <SelectItem value="both">Both Sessions</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select onValueChange={(value) => handleMarkAllAbsent(value as "morning" | "afternoon" | "both")}>
                    <SelectTrigger className="w-[160px] h-9 text-sm">
                      <XCircle className="mr-1 h-4 w-4 text-red-600" />
                      <SelectValue placeholder="Mark Absent" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="morning">Morning Only</SelectItem>
                      <SelectItem value="afternoon">Afternoon Only</SelectItem>
                      <SelectItem value="both">Both Sessions</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Attendance Table */}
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
                      <TableHead className="min-w-[150px]">Student Name</TableHead>
                      <TableHead className="min-w-[100px]">Student ID</TableHead>
                      <TableHead className="text-center min-w-[140px]">
                        <div className="flex items-center justify-center gap-2">
                          <div className="h-2 w-2 rounded-full bg-amber-500" />
                          Morning
                        </div>
                      </TableHead>
                      <TableHead className="text-center min-w-[140px]">
                        <div className="flex items-center justify-center gap-2">
                          <div className="h-2 w-2 rounded-full bg-blue-500" />
                          Afternoon
                        </div>
                      </TableHead>
                      <TableHead className="min-w-[150px]">Remarks</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredStudents.map((enrollment, index) => {
                      const student = enrollment.students
                      const record = attendanceRecords[enrollment.student_id]
                      return (
                        <TableRow key={enrollment.id}>
                          <TableCell className="font-medium">{index + 1}</TableCell>
                          <TableCell>
                            <div>
                              <p className="font-medium">{student?.full_name || "Unknown"}</p>
                              <p className="text-xs text-muted-foreground">{student?.email || "-"}</p>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm">{(student as any)?.student_id || "-"}</TableCell>
                          
                          {/* Morning Status */}
                          <TableCell>
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                variant={record?.morning_status === "present" ? "default" : "outline"}
                                size="sm"
                                className={record?.morning_status === "present" ? "bg-green-600 hover:bg-green-700" : ""}
                                onClick={() => handleStatusChange(enrollment.student_id, "morning", "present")}
                                title="Present"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </Button>
                              <Button
                                variant={record?.morning_status === "absent" ? "default" : "outline"}
                                size="sm"
                                className={record?.morning_status === "absent" ? "bg-red-600 hover:bg-red-700" : ""}
                                onClick={() => handleStatusChange(enrollment.student_id, "morning", "absent")}
                                title="Absent"
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>

                          {/* Afternoon Status */}
                          <TableCell>
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                variant={record?.afternoon_status === "present" ? "default" : "outline"}
                                size="sm"
                                className={record?.afternoon_status === "present" ? "bg-green-600 hover:bg-green-700" : ""}
                                onClick={() => handleStatusChange(enrollment.student_id, "afternoon", "present")}
                                title="Present"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </Button>
                              <Button
                                variant={record?.afternoon_status === "absent" ? "default" : "outline"}
                                size="sm"
                                className={record?.afternoon_status === "absent" ? "bg-red-600 hover:bg-red-700" : ""}
                                onClick={() => handleStatusChange(enrollment.student_id, "afternoon", "absent")}
                                title="Absent"
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>

                          <TableCell>
                            <Input
                              placeholder="Add remarks..."
                              value={record?.remarks || ""}
                              onChange={(e) => handleRemarksChange(enrollment.student_id, e.target.value)}
                              className="h-8 text-sm"
                            />
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}

            {/* Save Button */}
            {filteredStudents.length > 0 && (
              <div className="flex items-center justify-between pt-4 border-t">
                <p className="text-sm text-muted-foreground">
                  {hasUnsavedChanges ? (
                    <span className="text-yellow-600">You have unsaved changes</span>
                  ) : existingAttendance.length > 0 ? (
                    <span className="text-green-600">Attendance saved for this date</span>
                  ) : (
                    "Mark attendance and save your changes"
                  )}
                </p>
                <Button 
                  onClick={handleSaveAttendance} 
                  disabled={isSaving || Object.keys(attendanceRecords).length === 0}
                >
                  {isSaving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  Save Attendance
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
