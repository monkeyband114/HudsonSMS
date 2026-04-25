"use client"

import React from "react"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
import { 
  Plus, 
  Pencil, 
  Trash2,
  Loader2,
  Calendar,
  CheckCircle,
  Users,
  ArrowRight
} from "lucide-react"

interface AcademicSession {
  id: string
  session_name: string
  term: string
  is_active: boolean
  start_date: string | null
  end_date: string | null
  created_at: string
}

export default function SessionsPage() {
  const [sessions, setSessions] = useState<AcademicSession[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingSession, setEditingSession] = useState<AcademicSession | null>(null)
  const [isPromoting, setIsPromoting] = useState(false)
  const [promoteFromSession, setPromoteFromSession] = useState<string | null>(null)
  const [promoteToSession, setPromoteToSession] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    session_name: "",
    term: "First",
    start_date: "",
    end_date: "",
  })
  const [isSaving, setIsSaving] = useState(false)

  const supabase = createClient()

  useEffect(() => {
    fetchSessions()
  }, [])

  const fetchSessions = async () => {
    setIsLoading(true)
    const { data, error } = await supabase
      .from("academic_sessions")
      .select("*")
      .order("session_name", { ascending: false })
      .order("term")

    if (data) setSessions(data)
    setIsLoading(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)

    try {
      const payload = {
        session_name: formData.session_name,
        term: formData.term,
        start_date: formData.start_date || null,
        end_date: formData.end_date || null,
      }

      if (editingSession) {
        await supabase
          .from("academic_sessions")
          .update(payload)
          .eq("id", editingSession.id)
      } else {
        await supabase.from("academic_sessions").insert(payload)
      }
      
      setIsDialogOpen(false)
      setEditingSession(null)
      setFormData({ session_name: "", term: "First", start_date: "", end_date: "" })
      fetchSessions()
    } catch (error) {
      console.error("Error saving session:", error)
    } finally {
      setIsSaving(false)
    }
  }

  const handleEdit = (session: AcademicSession) => {
    setEditingSession(session)
    setFormData({
      session_name: session.session_name,
      term: session.term,
      start_date: session.start_date || "",
      end_date: session.end_date || "",
    })
    setIsDialogOpen(true)
  }

  const handleDelete = async (sessionId: string) => {
    if (!confirm("Are you sure? This will also delete all associated fees.")) return

    await supabase.from("academic_sessions").delete().eq("id", sessionId)
    fetchSessions()
  }

  const handleSetActive = async (sessionId: string) => {
    try {
      const response = await fetch("/api/admin/set-active-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      })

      if (!response.ok) {
        const result = await response.json()
        alert(`Error: ${result.error}`)
        return
      }

      // Refresh the sessions list
      fetchSessions()
    } catch (error) {
      console.error("[v0] Error setting active session:", error)
      alert("Failed to set active session")
    }
  }

  const handlePromoteStudents = async (newSessionId: string) => {
    if (!promoteFromSession) {
      alert("Please select a previous session to copy enrollments from")
      return
    }

    if (!confirm(`This will copy all enrollments from the selected session to "${sessions.find(s => s.id === newSessionId)?.session_name}" session. Continue?`)) {
      return
    }

    setIsPromoting(true)
    try {
      const response = await fetch("/api/admin/promote-students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          previousSessionId: promoteFromSession,
          newSessionId: newSessionId,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        alert(`Error: ${result.error}`)
        return
      }

      alert(`Success! ${result.promotedCount} students promoted to the new session.`)
      setPromoteFromSession(null)
      setPromoteToSession(null)
    } catch (error) {
      console.error("[v0] Error promoting students:", error)
      alert("Failed to promote students")
    } finally {
      setIsPromoting(false)
    }
  }

  const activeSession = sessions.find(s => s.is_active)

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Academic Sessions</h2>
          <p className="text-muted-foreground">Manage school terms and academic years</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open)
          if (!open) {
            setEditingSession(null)
            setFormData({ session_name: "", term: "First", start_date: "", end_date: "" })
          }
        }}>
          <DialogTrigger asChild>
            <Button className="bg-primary hover:bg-primary/90">
              <Plus className="mr-2 h-4 w-4" />
              Add Session
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingSession ? "Edit Session" : "Add New Session"}</DialogTitle>
              <DialogDescription>
                {editingSession ? "Update the session details" : "Create a new academic session"}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit}>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="session_name">Session Name *</Label>
                  <Input
                    id="session_name"
                    placeholder="e.g., 2025/2026"
                    value={formData.session_name}
                    onChange={(e) => setFormData({ ...formData, session_name: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="term">Term *</Label>
                  <Select
                    value={formData.term}
                    onValueChange={(value) => setFormData({ ...formData, term: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select term" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="First">First Term</SelectItem>
                      <SelectItem value="Second">Second Term</SelectItem>
                      <SelectItem value="Third">Third Term</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="start_date">Start Date</Label>
                    <Input
                      id="start_date"
                      type="date"
                      value={formData.start_date}
                      onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="end_date">End Date</Label>
                    <Input
                      id="end_date"
                      type="date"
                      value={formData.end_date}
                      onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                    />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : editingSession ? "Update Session" : "Create Session"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Active Session Card */}
      <Card className="border-primary/50 bg-primary/5">
        <CardContent className="p-4">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-primary/20">
              <CheckCircle className="h-6 w-6 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Current Active Session</p>
              <p className="text-xl font-bold text-primary">
                {activeSession 
                  ? `${activeSession.session_name} - ${activeSession.term} Term`
                  : "No active session set"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Promote Students Card */}
      {sessions.length > 1 && (
        <Card className="border-blue-200 bg-blue-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-blue-600" />
              Promote Students to New Session
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Automatically copy all student enrollments from a previous session to a new session. Students will be enrolled in the same classes they were in the previous session.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
              <div className="flex-1">
                <Label htmlFor="from-session" className="text-sm font-medium mb-2 block">
                  Copy enrollments from:
                </Label>
                <Select value={promoteFromSession || ""} onValueChange={setPromoteFromSession}>
                  <SelectTrigger id="from-session">
                    <SelectValue placeholder="Select a previous session" />
                  </SelectTrigger>
                  <SelectContent>
                    {sessions.map((session) => (
                      <SelectItem key={session.id} value={session.id}>
                        {session.session_name} - {session.term} Term
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1">
                <Label htmlFor="to-session" className="text-sm font-medium mb-2 block">
                  To session:
                </Label>
                <Select value={promoteToSession || ""} onValueChange={setPromoteToSession}>
                  <SelectTrigger id="to-session" disabled={!promoteFromSession || isPromoting}>
                    <SelectValue placeholder="Select target session" />
                  </SelectTrigger>
                  <SelectContent>
                    {sessions
                      .filter((s) => s.id !== promoteFromSession)
                      .map((session) => (
                        <SelectItem key={session.id} value={session.id}>
                          {session.session_name} - {session.term} Term
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                onClick={() => {
                  if (promoteToSession) handlePromoteStudents(promoteToSession)
                }}
                disabled={!promoteFromSession || !promoteToSession || isPromoting}
                className="gap-2"
              >
                {isPromoting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Promoting...
                  </>
                ) : (
                  <>
                    <ArrowRight className="h-4 w-4" />
                    Promote Students
                  </>
                )}
              </Button>
            </div>
            <p className="text-xs text-blue-600 font-medium">
              Tip: Use this when starting a new session to automatically enroll students in their previous classes.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Sessions Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Sessions</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="text-center py-12">
              <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium text-foreground mb-2">No sessions yet</h3>
              <p className="text-muted-foreground mb-4">Get started by adding your first academic session</p>
              <Button onClick={() => setIsDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Session
              </Button>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Session</TableHead>
                    <TableHead>Term</TableHead>
                    <TableHead>Start Date</TableHead>
                    <TableHead>End Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sessions.map((session) => (
                    <TableRow key={session.id}>
                      <TableCell className="font-medium">{session.session_name}</TableCell>
                      <TableCell>{session.term} Term</TableCell>
                      <TableCell>{session.start_date || "-"}</TableCell>
                      <TableCell>{session.end_date || "-"}</TableCell>
                      <TableCell>
                        {session.is_active ? (
                          <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Active</Badge>
                        ) : (
                          <Badge variant="secondary">Inactive</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {!session.is_active && (
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={() => handleSetActive(session.id)}
                            >
                              Set Active
                            </Button>
                          )}
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(session)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={() => handleDelete(session.id)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
