"use client"

import React from "react"
import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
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
  DialogFooter,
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
import { Checkbox } from "@/components/ui/checkbox"
import { 
  Plus, 
  Pencil, 
  Trash2,
  Loader2,
  BookOpen,
  ChevronRight,
  Library,
  Users,
  AlertCircle,
  Check
} from "lucide-react"

interface Class {
  id: string
  class_name: string
  description: string | null
  created_at: string
}

interface Subject {
  id: string
  subject_name: string
  subject_code: string | null
}

interface ClassSubject {
  id: string
  class_id: string
  subject_id: string
  teacher_id: string | null
  subjects: Subject
  teacher?: {
    id: string
    full_name: string
  } | null
}

interface Teacher {
  id: string
  full_name: string
}

type ClassSubjectRow = Omit<ClassSubject, "subjects" | "teacher">

export default function ClassesPage() {
  const [classes, setClasses] = useState<Class[]>([])
  const [allSubjects, setAllSubjects] = useState<Subject[]>([])
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [classSubjects, setClassSubjects] = useState<Map<string, ClassSubject[]>>(new Map())
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isSubjectDialogOpen, setIsSubjectDialogOpen] = useState(false)
  const [editingClass, setEditingClass] = useState<Class | null>(null)
  const [selectedClass, setSelectedClass] = useState<Class | null>(null)
  const [expandedClassId, setExpandedClassId] = useState<string | null>(null)
  const [formData, setFormData] = useState({ class_name: "", description: "" })
  const [isSaving, setIsSaving] = useState(false)
  const [isSavingSubjects, setIsSavingSubjects] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  
  // Subject assignment state
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<Set<string>>(new Set())
  const [subjectTeacherMap, setSubjectTeacherMap] = useState<Map<string, string>>(new Map())

  const supabase = createClient()

  useEffect(() => {
    fetchData()
  }, [])

  useEffect(() => {
    if (success || error) {
      const timer = setTimeout(() => {
        setSuccess(null)
        setError(null)
      }, 3000)
      return () => clearTimeout(timer)
    }
  }, [success, error])

  const fetchData = async () => {
    setIsLoading(true)
    
    const [classesRes, subjectsRes, teachersRes] = await Promise.all([
      supabase.from("classes").select("*").order("class_name"),
      supabase.from("subjects").select("id, subject_name, subject_code").order("subject_name"),
      supabase.from("users").select("id, full_name").eq("role", "teacher").eq("account_status", "active").order("full_name")
    ])

    if (classesRes.data) setClasses(classesRes.data)
    if (subjectsRes.data) setAllSubjects(subjectsRes.data)
    if (teachersRes.data) setTeachers(teachersRes.data)

    // Fetch all class subjects with their subject details
    if (classesRes.data && classesRes.data.length > 0) {
      const classIds = classesRes.data.map((c: Class) => c.id)
      
      const { data: csData, error: csError } = await supabase
        .from("class_subjects")
        .select("id, class_id, subject_id, teacher_id")
        .in("class_id", classIds)

      if (!csError && csData) {
        // Get subject details for all class subjects
        const subjectIds = [...new Set(csData.map((cs: ClassSubjectRow) => cs.subject_id))]
        const teacherIds = [...new Set(csData.filter((cs: ClassSubjectRow) => cs.teacher_id).map((cs: ClassSubjectRow) => cs.teacher_id!))]

        const { data: subjectDetails } = await supabase
          .from("subjects")
          .select("id, subject_name, subject_code")
          .in("id", subjectIds)

        const { data: teacherDetails } = teacherIds.length > 0 
          ? await supabase.from("users").select("id, full_name").in("id", teacherIds)
          : { data: [] }

        const subjectMap = new Map<string, Subject>(subjectDetails?.map((s: Subject) => [s.id, s]) || [])
        const teacherMap = new Map<string, Teacher>(teacherDetails?.map((t: Teacher) => [t.id, t]) || [])

        // Group by class
        const grouped = new Map<string, ClassSubject[]>()
        csData.forEach((cs: ClassSubjectRow) => {
          const existing = grouped.get(cs.class_id) || []
          existing.push({
            ...cs,
            subjects: subjectMap.get(cs.subject_id) as Subject,
            teacher: cs.teacher_id ? teacherMap.get(cs.teacher_id) : null
          })
          grouped.set(cs.class_id, existing)
        })
        setClassSubjects(grouped)
      }
    }
    
    setIsLoading(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    setError(null)

    try {
      if (editingClass) {
        const { error: updateError } = await supabase
          .from("classes")
          .update({ class_name: formData.class_name, description: formData.description || null })
          .eq("id", editingClass.id)

        if (updateError) throw updateError
        setSuccess("Class updated successfully")
      } else {
        const { error: insertError } = await supabase
          .from("classes")
          .insert({ class_name: formData.class_name, description: formData.description || null })

        if (insertError) throw insertError
        setSuccess("Class created successfully")
      }
      
      setIsDialogOpen(false)
      setEditingClass(null)
      setFormData({ class_name: "", description: "" })
      fetchData()
    } catch (err: any) {
      console.error("Error saving class:", err)
      setError(err.message || "Failed to save class")
    } finally {
      setIsSaving(false)
    }
  }

  const handleEdit = (cls: Class) => {
    setEditingClass(cls)
    setFormData({ class_name: cls.class_name, description: cls.description || "" })
    setIsDialogOpen(true)
  }

  const handleDelete = async (classId: string) => {
    if (!confirm("Are you sure? This will also remove all subject assignments for this class.")) return

    const { error: deleteError } = await supabase.from("classes").delete().eq("id", classId)
    
    if (deleteError) {
      setError("Failed to delete class")
    } else {
      setSuccess("Class deleted successfully")
      if (expandedClassId === classId) setExpandedClassId(null)
      fetchData()
    }
  }

  const openSubjectDialog = (cls: Class) => {
    setSelectedClass(cls)
    
    // Pre-select currently assigned subjects
    const currentSubjects = classSubjects.get(cls.id) || []
    setSelectedSubjectIds(new Set(currentSubjects.map(cs => cs.subject_id)))
    
    // Pre-fill teacher assignments
    const teacherAssignments = new Map<string, string>()
    currentSubjects.forEach(cs => {
      if (cs.teacher_id) {
        teacherAssignments.set(cs.subject_id, cs.teacher_id)
      }
    })
    setSubjectTeacherMap(teacherAssignments)
    
    setIsSubjectDialogOpen(true)
  }

  const toggleSubjectSelection = (subjectId: string) => {
    const newSelection = new Set(selectedSubjectIds)
    if (newSelection.has(subjectId)) {
      newSelection.delete(subjectId)
      // Also remove teacher assignment
      const newTeacherMap = new Map(subjectTeacherMap)
      newTeacherMap.delete(subjectId)
      setSubjectTeacherMap(newTeacherMap)
    } else {
      newSelection.add(subjectId)
    }
    setSelectedSubjectIds(newSelection)
  }

  const setTeacherForSubject = (subjectId: string, teacherId: string) => {
    const newMap = new Map(subjectTeacherMap)
    if (teacherId === "none") {
      newMap.delete(subjectId)
    } else {
      newMap.set(subjectId, teacherId)
    }
    setSubjectTeacherMap(newMap)
  }

  const handleSaveSubjects = async () => {
    if (!selectedClass) return
    
    setIsSavingSubjects(true)
    setError(null)

    try {
      // Get the current user for added_by
      const { data: { user } } = await supabase.auth.getUser()

      // Delete all existing class subjects for this class
      await supabase
        .from("class_subjects")
        .delete()
        .eq("class_id", selectedClass.id)

      // Insert new selections
      if (selectedSubjectIds.size > 0) {
        const inserts = Array.from(selectedSubjectIds).map(subjectId => ({
          class_id: selectedClass.id,
          subject_id: subjectId,
          teacher_id: subjectTeacherMap.get(subjectId) || null,
          added_by: user?.id || null
        }))

        const { error: insertError } = await supabase
          .from("class_subjects")
          .insert(inserts)

        if (insertError) throw insertError
      }

      setSuccess(`Subjects updated for ${selectedClass.class_name}`)
      setIsSubjectDialogOpen(false)
      fetchData()
    } catch (err: any) {
      console.error("Error saving subjects:", err)
      setError(err.message || "Failed to save subject assignments")
    } finally {
      setIsSavingSubjects(false)
    }
  }

  const getSubjectsForClass = (classId: string) => {
    return classSubjects.get(classId) || []
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Classes</h2>
          <p className="text-muted-foreground">Manage classes and assign subjects</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open)
          if (!open) {
            setEditingClass(null)
            setFormData({ class_name: "", description: "" })
          }
        }}>
          <DialogTrigger asChild>
            <Button className="bg-primary hover:bg-primary/90">
              <Plus className="mr-2 h-4 w-4" />
              Add Class
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingClass ? "Edit Class" : "Add New Class"}</DialogTitle>
              <DialogDescription>
                {editingClass ? "Update the class details" : "Create a new class for your school"}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit}>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="class_name">Class Name *</Label>
                  <Input
                    id="class_name"
                    placeholder="e.g., Primary 1"
                    value={formData.class_name}
                    onChange={(e) => setFormData({ ...formData, class_name: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    placeholder="Brief description of the class"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : editingClass ? "Update Class" : "Create Class"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Feedback Messages */}
      {error && (
        <div className="flex items-center gap-2 p-4 bg-destructive/10 text-destructive rounded-lg">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <p className="text-sm">{error}</p>
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 p-4 bg-green-500/10 text-green-600 rounded-lg">
          <Check className="h-5 w-5 shrink-0" />
          <p className="text-sm">{success}</p>
        </div>
      )}

      {/* Subject Assignment Dialog */}
      <Dialog open={isSubjectDialogOpen} onOpenChange={setIsSubjectDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>Assign Subjects to {selectedClass?.class_name}</DialogTitle>
            <DialogDescription>
              Select subjects and optionally assign a teacher for each
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto py-4">
            {allSubjects.length === 0 ? (
              <div className="text-center py-8">
                <Library className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No subjects available. Create subjects first from the Subjects page.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {allSubjects.map((subject) => {
                  const isSelected = selectedSubjectIds.has(subject.id)
                  const assignedTeacher = subjectTeacherMap.get(subject.id)
                  
                  return (
                    <div 
                      key={subject.id} 
                      className={`flex items-center gap-4 p-3 rounded-lg border transition-colors ${
                        isSelected ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                      }`}
                    >
                      <Checkbox
                        id={`subject-${subject.id}`}
                        checked={isSelected}
                        onCheckedChange={() => toggleSubjectSelection(subject.id)}
                      />
                      <div className="flex-1 min-w-0">
                        <label 
                          htmlFor={`subject-${subject.id}`}
                          className="font-medium cursor-pointer"
                        >
                          {subject.subject_name}
                        </label>
                        {subject.subject_code && (
                          <Badge variant="outline" className="ml-2">{subject.subject_code}</Badge>
                        )}
                      </div>
                      {isSelected && (
                        <Select
                          value={assignedTeacher || "none"}
                          onValueChange={(value) => setTeacherForSubject(subject.id, value)}
                        >
                          <SelectTrigger className="w-[180px]">
                            <SelectValue placeholder="Assign teacher" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">No teacher</SelectItem>
                            {teachers.map((teacher) => (
                              <SelectItem key={teacher.id} value={teacher.id}>
                                {teacher.full_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
          <DialogFooter className="border-t pt-4">
            <div className="flex items-center justify-between w-full">
              <p className="text-sm text-muted-foreground">
                {selectedSubjectIds.size} subject{selectedSubjectIds.size !== 1 ? "s" : ""} selected
              </p>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setIsSubjectDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSaveSubjects} disabled={isSavingSubjects}>
                  {isSavingSubjects ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Check className="mr-2 h-4 w-4" />
                      Save Assignments
                    </>
                  )}
                </Button>
              </div>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-primary/10">
                <BookOpen className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Classes</p>
                <p className="text-2xl font-bold">{classes.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-secondary/50">
                <Library className="h-6 w-6 text-secondary-foreground" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Available Subjects</p>
                <p className="text-2xl font-bold">{allSubjects.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-green-500/10">
                <Users className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Active Teachers</p>
                <p className="text-2xl font-bold">{teachers.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Classes List */}
      <Card>
        <CardHeader>
          <CardTitle>All Classes</CardTitle>
          <CardDescription>
            Click on a class to view or manage its subjects
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : classes.length === 0 ? (
            <div className="text-center py-12">
              <BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium text-foreground mb-2">No classes yet</h3>
              <p className="text-muted-foreground mb-4">Get started by adding your first class</p>
              <Button onClick={() => setIsDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Class
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {classes.map((cls) => {
                const subjects = getSubjectsForClass(cls.id)
                const isExpanded = expandedClassId === cls.id
                
                return (
                  <div key={cls.id} className="border rounded-lg overflow-hidden">
                    <div 
                      className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/50 transition-colors"
                      onClick={() => setExpandedClassId(isExpanded ? null : cls.id)}
                    >
                      <div className="flex items-center gap-3">
                        <ChevronRight className={`h-5 w-5 text-muted-foreground transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                        <div>
                          <h4 className="font-medium">{cls.class_name}</h4>
                          <p className="text-sm text-muted-foreground">
                            {subjects.length} subject{subjects.length !== 1 ? "s" : ""} assigned
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openSubjectDialog(cls)}
                        >
                          <Library className="mr-2 h-4 w-4" />
                          Manage Subjects
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(cls)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          onClick={() => handleDelete(cls.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    
                    {isExpanded && (
                      <div className="border-t bg-muted/30 p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h5 className="text-sm font-medium">Assigned Subjects</h5>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openSubjectDialog(cls)}
                          >
                            <Plus className="mr-2 h-3 w-3" />
                            Add/Remove Subjects
                          </Button>
                        </div>
                        {subjects.length === 0 ? (
                          <p className="text-sm text-muted-foreground py-4 text-center">
                            No subjects assigned yet. Click "Add/Remove Subjects" to get started.
                          </p>
                        ) : (
                          <div className="rounded-md border bg-background">
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>Subject</TableHead>
                                  <TableHead>Code</TableHead>
                                  <TableHead>Assigned Teacher</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {subjects.map((cs) => (
                                  <TableRow key={cs.id}>
                                    <TableCell className="font-medium">
                                      {cs.subjects?.subject_name || "Unknown"}
                                    </TableCell>
                                    <TableCell>
                                      {cs.subjects?.subject_code ? (
                                        <Badge variant="outline">{cs.subjects.subject_code}</Badge>
                                      ) : (
                                        "-"
                                      )}
                                    </TableCell>
                                    <TableCell>
                                      {cs.teacher ? (
                                        <span className="text-foreground">{cs.teacher.full_name}</span>
                                      ) : (
                                        <span className="text-muted-foreground">Not assigned</span>
                                      )}
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
