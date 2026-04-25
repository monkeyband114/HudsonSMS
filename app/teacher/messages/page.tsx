"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
  Plus,
  Loader2,
  Mail,
  Send,
  Users,
  Eye,
  Inbox,
  GraduationCap,
} from "lucide-react"

interface Message {
  id: string
  sender_id: string
  recipient_id: string | null
  recipient_type: string
  subject: string
  content: string
  is_read: boolean
  created_at: string
  sender?: { full_name: string }
  recipient?: { full_name: string } | null
}

interface ClassData {
  id: string
  class_name: string
}

interface Student {
  id: string
  full_name: string
  student_id: string | null
  admission_number: string | null
}

export default function TeacherMessagesPage() {
  const supabase = createClient()
  const [sentMessages, setSentMessages] = useState<Message[]>([])
  const [receivedMessages, setReceivedMessages] = useState<Message[]>([])
  const [myClasses, setMyClasses] = useState<ClassData[]>([])
  const [classStudents, setClassStudents] = useState<Student[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [viewingMessage, setViewingMessage] = useState<Message | null>(null)
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [selectedClass, setSelectedClass] = useState<string>("")

  const [formData, setFormData] = useState({
    recipient_type: "student",
    recipient_id: "",
    class_id: "",
    subject: "",
    content: "",
  })

  // ─── Fetch initial data ─────────────────────────────────────────────────────
  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // The users table id matches auth.users id directly
      setCurrentUserId(user.id)

      // Fetch sent messages
      const { data: sent } = await supabase
        .from("messages")
        .select("*, recipient:recipient_id(full_name)")
        .eq("sender_id", user.id)
        .order("created_at", { ascending: false })

      // Fetch received messages
      const { data: received } = await supabase
        .from("messages")
        .select("*, sender:sender_id(full_name)")
        .or(`recipient_id.eq.${user.id},recipient_type.eq.teachers,recipient_type.eq.all`)
        .neq("sender_id", user.id)
        .order("created_at", { ascending: false })

      // Fetch teacher's assigned classes
      const { data: teacherClasses } = await supabase
        .from("teacher_class_assignments")
        .select("class_id, classes(id, class_name)")
        .eq("teacher_id", user.id)

      if (sent) setSentMessages(sent)
      if (received) setReceivedMessages(received)
      if (teacherClasses) {
        const classes = teacherClasses
          .map((tc: any) => tc.classes)
          .filter(Boolean)
        setMyClasses(classes)
      }

      setIsLoading(false)
    }
    load()
  }, [])

  // ─── Load students when class is selected ───────────────────────────────────
  useEffect(() => {
    async function loadStudents() {
      if (!formData.class_id) {
        setClassStudents([])
        return
      }
      
      // Get active session first
      const { data: activeSession } = await supabase
        .from("academic_sessions")
        .select("id")
        .eq("is_active", true)
        .single()
      
      if (!activeSession) {
        setClassStudents([])
        return
      }
      
      // Use student_enrollments_v2 table
      const { data, error } = await supabase
        .from("student_enrollments_v2")
        .select("student_id, users:student_id(id, full_name, student_id, admission_number)")
        .eq("class_id", formData.class_id)
        .eq("session_id", activeSession.id)

      if (error) {
        setClassStudents([])
        return
      }
      
      if (data) {
        const students = data
          .map((e: any) => e.users)
          .filter(Boolean) as Student[]
        setClassStudents(students)
      }
    }
    loadStudents()
  }, [formData.class_id])

  // ─── Send message ────────────────────────────────────────────────────────────
  const handleSend = async () => {
    if (!formData.subject.trim() || !formData.content.trim()) {
      alert("Please fill in subject and message content.")
      return
    }
    if (formData.recipient_type === "student" && !formData.recipient_id) {
      alert("Please select a student.")
      return
    }

    setIsSending(true)
    const payload: any = {
      sender_id: currentUserId,
      subject: formData.subject,
      content: formData.content,
      topic: formData.subject, // Required field - use subject as topic
      is_read: false,
      recipient_type: formData.recipient_type || "student", // Ensure recipient_type is always set
      recipient_id: formData.recipient_type === "student" ? formData.recipient_id : null, // Can be null for class messages
    }

    if (formData.recipient_type === "class") {
      // Send to all students in class
      if (!formData.class_id) {
        alert("Please select a class.")
        setIsSending(false)
        return
      }
      payload.recipient_type = `class:${formData.class_id}`
    }

    const { error } = await supabase.from("messages").insert(payload)

    if (error) {
      console.error("[v0] Message send error:", error)
      alert(`Failed to send message: ${error.message}`)
    } else {
      // Refresh sent
      const { data: sent } = await supabase
        .from("messages")
        .select("*, recipient:recipient_id(full_name)")
        .eq("sender_id", currentUserId)
        .order("created_at", { ascending: false })
      if (sent) setSentMessages(sent)

      setFormData({ recipient_type: "student", recipient_id: "", class_id: "", subject: "", content: "" })
      setIsDialogOpen(false)
    }
    setIsSending(false)
  }

  const markAsRead = async (msg: Message) => {
    setViewingMessage(msg)
    if (!msg.is_read && msg.recipient_id === currentUserId) {
      await supabase.from("messages").update({ is_read: true }).eq("id", msg.id)
      setReceivedMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, is_read: true } : m))
      )
    }
  }

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString("en-US", {
      month: "short", day: "numeric", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    })

  const unreadCount = receivedMessages.filter((m) => !m.is_read).length

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-muted animate-pulse rounded" />
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}><CardContent className="p-6"><div className="h-16 bg-muted animate-pulse rounded" /></CardContent></Card>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Messages</h1>
          <p className="text-muted-foreground">Send messages to students in your classes</p>
        </div>
        <Button onClick={() => setIsDialogOpen(true)} className="gap-2 shrink-0">
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">New Message</span>
          <span className="sm:hidden">New</span>
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10"><Send className="h-4 w-4 text-primary" /></div>
            <div>
              <p className="text-2xl font-bold">{sentMessages.length}</p>
              <p className="text-xs text-muted-foreground">Sent</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-100"><Inbox className="h-4 w-4 text-blue-600" /></div>
            <div>
              <p className="text-2xl font-bold">{receivedMessages.length}</p>
              <p className="text-xs text-muted-foreground">Received</p>
            </div>
          </CardContent>
        </Card>
        <Card className="col-span-2 sm:col-span-1">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-100"><Mail className="h-4 w-4 text-amber-600" /></div>
            <div>
              <p className="text-2xl font-bold">{unreadCount}</p>
              <p className="text-xs text-muted-foreground">Unread</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="sent">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="sent" className="flex-1 sm:flex-none gap-2">
            <Send className="h-4 w-4" /> Sent ({sentMessages.length})
          </TabsTrigger>
          <TabsTrigger value="received" className="flex-1 sm:flex-none gap-2">
            <Inbox className="h-4 w-4" /> Received ({receivedMessages.length})
            {unreadCount > 0 && (
              <Badge className="bg-primary text-primary-foreground text-xs ml-1">{unreadCount}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* SENT */}
        <TabsContent value="sent" className="mt-4 space-y-3">
          {sentMessages.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <Send className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                <p className="font-medium">No messages sent yet</p>
                <p className="text-sm text-muted-foreground mt-1">Click "New Message" to send your first message.</p>
              </CardContent>
            </Card>
          ) : (
            sentMessages.map((msg) => (
              <Card key={msg.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setViewingMessage(msg)}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-sm text-foreground truncate">{msg.subject}</p>
                        {msg.recipient_type?.startsWith("class:") ? (
                          <Badge variant="secondary" className="gap-1 shrink-0"><Users className="h-3 w-3" />Class</Badge>
                        ) : (
                          <Badge variant="secondary" className="gap-1 shrink-0"><GraduationCap className="h-3 w-3" />Student</Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        To: {(msg.recipient as any)?.full_name || (msg.recipient_type?.startsWith("class:") ? "Entire Class" : "All")}
                      </p>
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-1">{msg.content}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs text-muted-foreground whitespace-nowrap">{formatDate(msg.created_at)}</p>
                      <Button variant="ghost" size="sm" className="mt-1 h-7 gap-1 text-xs">
                        <Eye className="h-3 w-3" /> View
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        {/* RECEIVED */}
        <TabsContent value="received" className="mt-4 space-y-3">
          {receivedMessages.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <Inbox className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                <p className="font-medium">No messages received</p>
                <p className="text-sm text-muted-foreground mt-1">Messages sent to you will appear here.</p>
              </CardContent>
            </Card>
          ) : (
            receivedMessages.map((msg) => (
              <Card key={msg.id}
                className={`cursor-pointer hover:shadow-md transition-shadow ${!msg.is_read ? "ring-2 ring-primary/20 bg-primary/5" : ""}`}
                onClick={() => markAsRead(msg)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className={`text-sm truncate ${!msg.is_read ? "font-bold text-foreground" : "font-medium text-foreground"}`}>{msg.subject}</p>
                        {!msg.is_read && <Badge className="bg-primary text-primary-foreground text-xs shrink-0">New</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        From: {(msg.sender as any)?.full_name || "System"}
                      </p>
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-1">{msg.content}</p>
                    </div>
                    <p className="text-xs text-muted-foreground whitespace-nowrap shrink-0">{formatDate(msg.created_at)}</p>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      {/* Compose Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg rounded-lg">
          <DialogHeader>
            <DialogTitle>New Message</DialogTitle>
            <DialogDescription>Send a message to a student or your entire class</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* Recipient Type */}
            <div className="space-y-2">
              <Label>Send To</Label>
              <Select
                value={formData.recipient_type}
                onValueChange={(v) => setFormData({ ...formData, recipient_type: v, recipient_id: "", class_id: "" })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select recipient type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="student">
                    <div className="flex items-center gap-2"><GraduationCap className="h-4 w-4" /> Individual Student</div>
                  </SelectItem>
                  <SelectItem value="class">
                    <div className="flex items-center gap-2"><Users className="h-4 w-4" /> Entire Class</div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Class selector — shown for both types */}
            {myClasses.length > 0 && (
              <div className="space-y-2">
                <Label>Select Class</Label>
                <Select
                  value={formData.class_id}
                  onValueChange={(v) => setFormData({ ...formData, class_id: v, recipient_id: "" })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a class" />
                  </SelectTrigger>
                  <SelectContent>
                    {myClasses.map((cls) => (
                      <SelectItem key={cls.id} value={cls.id}>{cls.class_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Student selector — only for individual */}
            {formData.recipient_type === "student" && formData.class_id && (
              <div className="space-y-2">
                <Label>Select Student</Label>
                <Select
                  value={formData.recipient_id}
                  onValueChange={(v) => setFormData({ ...formData, recipient_id: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a student" />
                  </SelectTrigger>
                  <SelectContent>
                    {classStudents.length === 0 ? (
                      <SelectItem value="none" disabled>No students in this class</SelectItem>
                    ) : (
                      classStudents.map((s) => (
                        <SelectItem key={s.id} value={s.id}>
                          {s.full_name} {s.student_id ? `(${s.student_id})` : s.admission_number ? `(${s.admission_number})` : ""}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Subject */}
            <div className="space-y-2">
              <Label htmlFor="subject">Subject</Label>
              <Input
                id="subject"
                placeholder="Message subject"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
              />
            </div>

            {/* Content */}
            <div className="space-y-2">
              <Label htmlFor="content">Message</Label>
              <Textarea
                id="content"
                placeholder="Type your message here..."
                rows={4}
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSend} disabled={isSending} className="gap-2">
              {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send Message
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Message Dialog */}
      <Dialog open={!!viewingMessage} onOpenChange={() => setViewingMessage(null)}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg rounded-lg">
          <DialogHeader>
            <DialogTitle className="text-lg">{viewingMessage?.subject}</DialogTitle>
            <DialogDescription>
              {viewingMessage?.sender_id === currentUserId
                ? `To: ${(viewingMessage?.recipient as any)?.full_name || (viewingMessage?.recipient_type?.startsWith("class:") ? "Entire Class" : "All")}`
                : `From: ${(viewingMessage?.sender as any)?.full_name || "System"}`}
              {" · "}
              {viewingMessage ? formatDate(viewingMessage.created_at) : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="bg-muted rounded-lg p-4 text-sm leading-relaxed whitespace-pre-wrap">
            {viewingMessage?.content}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewingMessage(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
