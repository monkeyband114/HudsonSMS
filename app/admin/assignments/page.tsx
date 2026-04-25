"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Loader2,
  UserPlus,
  Link2,
  Trash2,
  Search,
  GraduationCap,
  BookOpen,
} from "lucide-react"

interface Teacher {
  id: string
  full_name: string
  email: string
}

interface ClassData {
  id: string
  class_name: string
}

interface Subject {
  id: string
  subject_name: string
}

interface TeacherClassAssignment {
  id: string
  teacher_id: string
  class_id: string
  is_class_teacher: boolean
  users: Teacher
  classes: ClassData
}

interface TeacherSubjectAssignment {
  id: string
  teacher_id: string
  subject_id: string
  class_id: string
  users: Teacher
  subjects: Subject
  classes: ClassData
}

export default function AssignmentsPage() {
  const [loading, setLoading] = useState(true)
  
  // Data states
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [classes, setClasses] = useState<ClassData[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [teacherClassAssignments, setTeacherClassAssignments] = useState<TeacherClassAssignment[]>([])
  const [teacherSubjectAssignments, setTeacherSubjectAssignments] = useState<TeacherSubjectAssignment[]>([])
  
  // Assignment form states
  const [selectedTeacher, setSelectedTeacher] = useState("")
  const [selectedClass, setSelectedClass] = useState("")
  const [selectedSubject, setSelectedSubject] = useState("")
  const [isClassTeacher, setIsClassTeacher] = useState(false)
  const [assignmentLoading, setAssignmentLoading] = useState(false)
  const [teacherSearch, setTeacherSearch] = useState("")
  
  // Dialog states
  const [teacherClassDialogOpen, setTeacherClassDialogOpen] = useState(false)
  const [teacherSubjectDialogOpen, setTeacherSubjectDialogOpen] = useState(false)
  
  const supabase = createClient()

  useEffect(() => {
    fetchAssignmentData()
  }, [])

  async function fetchAssignmentData() {
    setLoading(true)
    try {
      const [
        teachersResult,
        classesResult,
        subjectsResult,
        teacherClassResult,
        teacherSubjectResult,
      ] = await Promise.all([
        supabase.from("users").select("id, full_name, email").eq("role", "teacher").eq("account_status", "active"),
        supabase.from("classes").select("id, class_name").order("class_name"),
        supabase.from("subjects").select("id, subject_name").order("subject_name"),
        supabase.from("teacher_class_assignments").select(`
          id, teacher_id, class_id, is_class_teacher,
          users:teacher_id (id, full_name, email),
          classes:class_id (id, class_name)
        `),
        supabase.from("teacher_subject_assignments").select(`
          id, teacher_id, subject_id, class_id,
          users:teacher_id (id, full_name, email),
          subjects:subject_id (id, subject_name),
          classes:class_id (id, class_name)
        `),
      ])
      
      setTeachers(teachersResult.data || [])
      setClasses(classesResult.data || [])
      setSubjects(subjectsResult.data || [])
      
      // Process assignments to handle array returns from Supabase
      const processedTeacherClass = (teacherClassResult.data || []).map((a: Record<string, unknown>) => ({
        ...a,
        users: Array.isArray(a.users) ? a.users[0] : a.users,
        classes: Array.isArray(a.classes) ? a.classes[0] : a.classes
      })) as TeacherClassAssignment[]
      
      const processedTeacherSubject = (teacherSubjectResult.data || []).map((a: Record<string, unknown>) => ({
        ...a,
        users: Array.isArray(a.users) ? a.users[0] : a.users,
        subjects: Array.isArray(a.subjects) ? a.subjects[0] : a.subjects,
        classes: Array.isArray(a.classes) ? a.classes[0] : a.classes
      })) as TeacherSubjectAssignment[]
      
      setTeacherClassAssignments(processedTeacherClass)
      setTeacherSubjectAssignments(processedTeacherSubject)
    } catch (error) {
      console.error("Error fetching assignment data:", error)
    } finally {
      setLoading(false)
    }
  }

  async function handleAssignTeacherToClass() {
    if (!selectedTeacher || !selectedClass) return
    
    setAssignmentLoading(true)
    try {
      const { error } = await supabase.from("teacher_class_assignments").insert({
        teacher_id: selectedTeacher,
        class_id: selectedClass,
        is_class_teacher: isClassTeacher
      })
      
      if (error) {
        if (error.code === "23505") {
          alert("This teacher is already assigned to this class.")
        } else {
          throw error
        }
      } else {
        await fetchAssignmentData()
        setSelectedTeacher("")
        setSelectedClass("")
        setIsClassTeacher(false)
        setTeacherClassDialogOpen(false)
      }
    } catch (error) {
      console.error("Error assigning teacher to class:", error)
      alert("Failed to assign teacher to class.")
    } finally {
      setAssignmentLoading(false)
    }
  }

  async function handleAssignTeacherToSubject() {
    if (!selectedTeacher || !selectedSubject || !selectedClass) return
    
    setAssignmentLoading(true)
    try {
      const { error } = await supabase.from("teacher_subject_assignments").insert({
        teacher_id: selectedTeacher,
        subject_id: selectedSubject,
        class_id: selectedClass
      })
      
      if (error) {
        if (error.code === "23505") {
          alert("This teacher is already assigned to this subject for this class.")
        } else {
          throw error
        }
      } else {
        await fetchAssignmentData()
        setSelectedTeacher("")
        setSelectedSubject("")
        setSelectedClass("")
        setTeacherSubjectDialogOpen(false)
      }
    } catch (error) {
      console.error("Error assigning teacher to subject:", error)
      alert("Failed to assign teacher to subject.")
    } finally {
      setAssignmentLoading(false)
    }
  }

  async function handleRemoveTeacherClassAssignment(id: string) {
    if (!confirm("Are you sure you want to remove this assignment?")) return
    
    try {
      const { error } = await supabase.from("teacher_class_assignments").delete().eq("id", id)
      if (error) throw error
      await fetchAssignmentData()
    } catch (error) {
      console.error("Error removing assignment:", error)
    }
  }

  async function handleRemoveTeacherSubjectAssignment(id: string) {
    if (!confirm("Are you sure you want to remove this assignment?")) return
    
    try {
      const { error } = await supabase.from("teacher_subject_assignments").delete().eq("id", id)
      if (error) throw error
      await fetchAssignmentData()
    } catch (error) {
      console.error("Error removing assignment:", error)
    }
  }

  const filteredTeachers = teachers.filter(t =>
    t.full_name.toLowerCase().includes(teacherSearch.toLowerCase()) ||
    t.email.toLowerCase().includes(teacherSearch.toLowerCase())
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Class & Subject Assignments</h1>
        <p className="text-muted-foreground mt-1">
          Assign teachers to classes and subjects
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 rounded-lg bg-blue-100">
              <GraduationCap className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Active Teachers</p>
              <p className="text-2xl font-bold">{teachers.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 rounded-lg bg-green-100">
              <BookOpen className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Class Assignments</p>
              <p className="text-2xl font-bold">{teacherClassAssignments.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="sm:col-span-2 lg:col-span-1">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 rounded-lg bg-purple-100">
              <Link2 className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Subject Assignments</p>
              <p className="text-2xl font-bold">{teacherSubjectAssignments.length}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Assignments Tabs */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Link2 className="h-5 w-5 text-primary" />
            Manage Assignments
          </CardTitle>
          <CardDescription>
            Assign teachers to classes and subjects
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="teacher-class" className="w-full">
            <TabsList className="w-full grid grid-cols-2 mb-4">
              <TabsTrigger value="teacher-class" className="text-xs sm:text-sm">
                Teacher to Class
              </TabsTrigger>
              <TabsTrigger value="teacher-subject" className="text-xs sm:text-sm">
                Teacher to Subject
              </TabsTrigger>
            </TabsList>
            
            {/* Teacher to Class Tab */}
            <TabsContent value="teacher-class" className="space-y-4 mt-0">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <p className="text-sm text-muted-foreground">
                  {teacherClassAssignments.length} assignment{teacherClassAssignments.length !== 1 ? "s" : ""}
                </p>
                <Dialog open={teacherClassDialogOpen} onOpenChange={setTeacherClassDialogOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm" className="w-full sm:w-auto">
                      <UserPlus className="h-4 w-4 mr-2" />
                      Assign Teacher to Class
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-[95vw] sm:max-w-md">
                    <DialogHeader>
                      <DialogTitle>Assign Teacher to Class</DialogTitle>
                      <DialogDescription>
                        Select a teacher and class to create an assignment
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Search Teacher</label>
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="Search by name or email..."
                            value={teacherSearch}
                            onChange={(e) => setTeacherSearch(e.target.value)}
                            className="pl-9"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Select Teacher</label>
                        <Select value={selectedTeacher} onValueChange={setSelectedTeacher}>
                          <SelectTrigger>
                            <SelectValue placeholder="Choose a teacher" />
                          </SelectTrigger>
                          <SelectContent>
                            {filteredTeachers.map((teacher) => (
                              <SelectItem key={teacher.id} value={teacher.id}>
                                {teacher.full_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Select Class</label>
                        <Select value={selectedClass} onValueChange={setSelectedClass}>
                          <SelectTrigger>
                            <SelectValue placeholder="Choose a class" />
                          </SelectTrigger>
                          <SelectContent>
                            {classes.map((cls) => (
                              <SelectItem key={cls.id} value={cls.id}>
                                {cls.class_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id="is-class-teacher"
                          checked={isClassTeacher}
                          onChange={(e) => setIsClassTeacher(e.target.checked)}
                          className="rounded border-gray-300"
                        />
                        <label htmlFor="is-class-teacher" className="text-sm font-medium">
                          Assign as Class Teacher
                        </label>
                      </div>
                      <Button 
                        onClick={handleAssignTeacherToClass} 
                        disabled={!selectedTeacher || !selectedClass || assignmentLoading}
                        className="w-full"
                      >
                        {assignmentLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                        Assign Teacher
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
              
              {/* Mobile Card View */}
              <div className="block sm:hidden space-y-3">
                {teacherClassAssignments.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8 border rounded-lg">
                    No teacher-class assignments yet
                  </div>
                ) : (
                  teacherClassAssignments.map((assignment) => (
                    <Card key={assignment.id} className="p-4">
                      <div className="flex justify-between items-start">
                        <div className="space-y-1">
                          <p className="font-medium">{assignment.users?.full_name || "Unknown"}</p>
                          <p className="text-sm text-muted-foreground">{assignment.classes?.class_name || "Unknown"}</p>
                          {assignment.is_class_teacher ? (
                            <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Class Teacher</Badge>
                          ) : (
                            <Badge variant="secondary">Subject Teacher</Badge>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          onClick={() => handleRemoveTeacherClassAssignment(assignment.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </Card>
                  ))
                )}
              </div>
              
              {/* Desktop Table View */}
              <div className="hidden sm:block rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Teacher</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {teacherClassAssignments.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                          No teacher-class assignments yet
                        </TableCell>
                      </TableRow>
                    ) : (
                      teacherClassAssignments.map((assignment) => (
                        <TableRow key={assignment.id}>
                          <TableCell className="font-medium">{assignment.users?.full_name || "Unknown"}</TableCell>
                          <TableCell>{assignment.classes?.class_name || "Unknown"}</TableCell>
                          <TableCell>
                            {assignment.is_class_teacher ? (
                              <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Class Teacher</Badge>
                            ) : (
                              <Badge variant="secondary">Subject Teacher</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                              onClick={() => handleRemoveTeacherClassAssignment(assignment.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>
            
            {/* Teacher to Subject Tab */}
            <TabsContent value="teacher-subject" className="space-y-4 mt-0">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <p className="text-sm text-muted-foreground">
                  {teacherSubjectAssignments.length} assignment{teacherSubjectAssignments.length !== 1 ? "s" : ""}
                </p>
                <Dialog open={teacherSubjectDialogOpen} onOpenChange={setTeacherSubjectDialogOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm" className="w-full sm:w-auto">
                      <UserPlus className="h-4 w-4 mr-2" />
                      Assign Teacher to Subject
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-[95vw] sm:max-w-md">
                    <DialogHeader>
                      <DialogTitle>Assign Teacher to Subject</DialogTitle>
                      <DialogDescription>
                        Select a teacher, subject, and class for the assignment
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Search Teacher</label>
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="Search by name or email..."
                            value={teacherSearch}
                            onChange={(e) => setTeacherSearch(e.target.value)}
                            className="pl-9"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Select Teacher</label>
                        <Select value={selectedTeacher} onValueChange={setSelectedTeacher}>
                          <SelectTrigger>
                            <SelectValue placeholder="Choose a teacher" />
                          </SelectTrigger>
                          <SelectContent>
                            {filteredTeachers.map((teacher) => (
                              <SelectItem key={teacher.id} value={teacher.id}>
                                {teacher.full_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Select Subject</label>
                        <Select value={selectedSubject} onValueChange={setSelectedSubject}>
                          <SelectTrigger>
                            <SelectValue placeholder="Choose a subject" />
                          </SelectTrigger>
                          <SelectContent>
                            {subjects.map((subject) => (
                              <SelectItem key={subject.id} value={subject.id}>
                                {subject.subject_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Select Class</label>
                        <Select value={selectedClass} onValueChange={setSelectedClass}>
                          <SelectTrigger>
                            <SelectValue placeholder="Choose a class" />
                          </SelectTrigger>
                          <SelectContent>
                            {classes.map((cls) => (
                              <SelectItem key={cls.id} value={cls.id}>
                                {cls.class_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <Button 
                        onClick={handleAssignTeacherToSubject} 
                        disabled={!selectedTeacher || !selectedSubject || !selectedClass || assignmentLoading}
                        className="w-full"
                      >
                        {assignmentLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                        Assign Teacher to Subject
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
              
              {/* Mobile Card View */}
              <div className="block sm:hidden space-y-3">
                {teacherSubjectAssignments.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8 border rounded-lg">
                    No teacher-subject assignments yet
                  </div>
                ) : (
                  teacherSubjectAssignments.map((assignment) => (
                    <Card key={assignment.id} className="p-4">
                      <div className="flex justify-between items-start">
                        <div className="space-y-1">
                          <p className="font-medium">{assignment.users?.full_name || "Unknown"}</p>
                          <p className="text-sm text-muted-foreground">
                            {assignment.subjects?.subject_name || "Unknown"} - {assignment.classes?.class_name || "Unknown"}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          onClick={() => handleRemoveTeacherSubjectAssignment(assignment.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </Card>
                  ))
                )}
              </div>
              
              {/* Desktop Table View */}
              <div className="hidden sm:block rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Teacher</TableHead>
                      <TableHead>Subject</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {teacherSubjectAssignments.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                          No teacher-subject assignments yet
                        </TableCell>
                      </TableRow>
                    ) : (
                      teacherSubjectAssignments.map((assignment) => (
                        <TableRow key={assignment.id}>
                          <TableCell className="font-medium">{assignment.users?.full_name || "Unknown"}</TableCell>
                          <TableCell>{assignment.subjects?.subject_name || "Unknown"}</TableCell>
                          <TableCell>{assignment.classes?.class_name || "Unknown"}</TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                              onClick={() => handleRemoveTeacherSubjectAssignment(assignment.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
