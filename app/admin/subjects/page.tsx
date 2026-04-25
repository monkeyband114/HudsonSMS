"use client"

import React from "react"
import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import { Badge } from "@/components/ui/badge"
import { 
  Plus, 
  Pencil, 
  Trash2,
  Loader2,
  Library,
  Search,
  AlertCircle
} from "lucide-react"

interface Subject {
  id: string
  subject_name: string
  subject_code: string | null
  created_at: string
}

interface ClassSubjectCount {
  subject_id: string
  count: number
}

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [subjectUsage, setSubjectUsage] = useState<Map<string, number>>(new Map())
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null)
  const [formData, setFormData] = useState({ subject_name: "", subject_code: "" })
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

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
    
    // Fetch all subjects
    const { data: subjectsData, error: subjectsError } = await supabase
      .from("subjects")
      .select("*")
      .order("subject_name")

    if (subjectsError) {
      console.error("Error fetching subjects:", subjectsError)
      setError("Failed to load subjects")
      setIsLoading(false)
      return
    }

    setSubjects(subjectsData || [])

    // Fetch usage counts from class_subjects
    const { data: usageData, error: usageError } = await supabase
      .from("class_subjects")
      .select("subject_id")

    if (!usageError && usageData) {
      const usageMap = new Map<string, number>()
      usageData.forEach((item: { subject_id: string }) => {
        const count = usageMap.get(item.subject_id) || 0
        usageMap.set(item.subject_id, count + 1)
      })
      setSubjectUsage(usageMap)
    }

    setIsLoading(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    setError(null)

    try {
      if (editingSubject) {
        const { error: updateError } = await supabase
          .from("subjects")
          .update({ 
            subject_name: formData.subject_name, 
            subject_code: formData.subject_code || null 
          })
          .eq("id", editingSubject.id)

        if (updateError) {
          if (updateError.code === "23505") {
            setError("A subject with this name already exists")
          } else {
            setError("Failed to update subject")
          }
          setIsSaving(false)
          return
        }
        setSuccess("Subject updated successfully")
      } else {
        const { error: insertError } = await supabase
          .from("subjects")
          .insert({ 
            subject_name: formData.subject_name, 
            subject_code: formData.subject_code || null 
          })

        if (insertError) {
          if (insertError.code === "23505") {
            setError("A subject with this name already exists")
          } else {
            setError("Failed to create subject")
          }
          setIsSaving(false)
          return
        }
        setSuccess("Subject created successfully")
      }
      
      setIsDialogOpen(false)
      setEditingSubject(null)
      setFormData({ subject_name: "", subject_code: "" })
      fetchData()
    } catch (err) {
      console.error("Error saving subject:", err)
      setError("An unexpected error occurred")
    } finally {
      setIsSaving(false)
    }
  }

  const handleEdit = (subject: Subject) => {
    setEditingSubject(subject)
    setFormData({ 
      subject_name: subject.subject_name, 
      subject_code: subject.subject_code || "" 
    })
    setIsDialogOpen(true)
  }

  const handleDelete = async (subjectId: string) => {
    const usageCount = subjectUsage.get(subjectId) || 0
    
    if (usageCount > 0) {
      setError(`Cannot delete this subject - it is assigned to ${usageCount} class${usageCount > 1 ? "es" : ""}. Remove it from all classes first.`)
      return
    }

    if (!confirm("Are you sure you want to delete this subject?")) return

    setIsDeleting(subjectId)

    const { error: deleteError } = await supabase
      .from("subjects")
      .delete()
      .eq("id", subjectId)

    if (deleteError) {
      console.error("Error deleting subject:", deleteError)
      setError("Failed to delete subject")
    } else {
      setSuccess("Subject deleted successfully")
      fetchData()
    }

    setIsDeleting(null)
  }

  const filteredSubjects = subjects.filter(
    (s) =>
      s.subject_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.subject_code?.toLowerCase().includes(searchQuery.toLowerCase()))
  )

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Subject Catalog</h2>
          <p className="text-muted-foreground">Manage the global list of subjects</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open)
          if (!open) {
            setEditingSubject(null)
            setFormData({ subject_name: "", subject_code: "" })
          }
        }}>
          <DialogTrigger asChild>
            <Button className="bg-primary hover:bg-primary/90">
              <Plus className="mr-2 h-4 w-4" />
              Add Subject
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingSubject ? "Edit Subject" : "Add New Subject"}</DialogTitle>
              <DialogDescription>
                {editingSubject 
                  ? "Update the subject details" 
                  : "Create a new subject that can be assigned to any class"}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit}>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="subject_name">Subject Name *</Label>
                  <Input
                    id="subject_name"
                    placeholder="e.g., Mathematics"
                    value={formData.subject_name}
                    onChange={(e) => setFormData({ ...formData, subject_name: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="subject_code">Subject Code (Optional)</Label>
                  <Input
                    id="subject_code"
                    placeholder="e.g., MTH"
                    value={formData.subject_code}
                    onChange={(e) => setFormData({ ...formData, subject_code: e.target.value.toUpperCase() })}
                    maxLength={5}
                  />
                  <p className="text-xs text-muted-foreground">Short code for the subject (max 5 characters)</p>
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
                  ) : editingSubject ? "Update Subject" : "Create Subject"}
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
          <Library className="h-5 w-5 shrink-0" />
          <p className="text-sm">{success}</p>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-primary/10">
                <Library className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Subjects</p>
                <p className="text-2xl font-bold">{subjects.length}</p>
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
                <p className="text-sm text-muted-foreground">In Use</p>
                <p className="text-2xl font-bold">
                  {Array.from(subjectUsage.values()).filter(v => v > 0).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search subjects..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Subjects Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Subjects</CardTitle>
          <CardDescription>
            These subjects can be assigned to any class
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filteredSubjects.length === 0 ? (
            <div className="text-center py-12">
              <Library className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium text-foreground mb-2">
                {searchQuery ? "No subjects found" : "No subjects yet"}
              </h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery 
                  ? "Try a different search term" 
                  : "Get started by adding your first subject"}
              </p>
              {!searchQuery && (
                <Button onClick={() => setIsDialogOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Subject
                </Button>
              )}
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Subject Name</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Classes Using</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSubjects.map((subject) => {
                    const usageCount = subjectUsage.get(subject.id) || 0
                    return (
                      <TableRow key={subject.id}>
                        <TableCell className="font-medium">{subject.subject_name}</TableCell>
                        <TableCell>
                          {subject.subject_code ? (
                            <Badge variant="outline">{subject.subject_code}</Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {usageCount > 0 ? (
                            <Badge variant="secondary">{usageCount} class{usageCount > 1 ? "es" : ""}</Badge>
                          ) : (
                            <span className="text-muted-foreground">Not assigned</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEdit(subject)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive hover:bg-destructive/10"
                              onClick={() => handleDelete(subject.id)}
                              disabled={isDeleting === subject.id || usageCount > 0}
                              title={usageCount > 0 ? "Remove from all classes first" : "Delete subject"}
                            >
                              {isDeleting === subject.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </Button>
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
    </div>
  )
}
