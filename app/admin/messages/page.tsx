"use client"

import React from "react"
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Badge } from "@/components/ui/badge"
import { 
  Plus, 
  MoreHorizontal,
  Trash2,
  Loader2,
  Mail,
  Send,
  Users,
  GraduationCap,
  Inbox,
  Eye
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
}

interface User {
  id: string
  full_name: string
  email: string
  role: string
}

export default function MessagesPage() {
  const [messages, setMessages] = useState<Message[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [viewingMessage, setViewingMessage] = useState<Message | null>(null)
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    recipient_type: "all",
    recipient_id: "",
    subject: "",
    content: "",
  })
  const [isSending, setIsSending] = useState(false)
  const [filterType, setFilterType] = useState<string>("all")

  const supabase = createClient()

  useEffect(() => {
    fetchData()
    getCurrentUser()
  }, [])

  const getCurrentUser = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (user) setCurrentUserId(user.id)
  }

  const fetchData = async () => {
    setIsLoading(true)
    
    const [messagesRes, usersRes] = await Promise.all([
      supabase
        .from("messages")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("users")
        .select("id, full_name, email, role")
        .in("role", ["teacher", "student"])
        .eq("account_status", "active")
        .order("full_name")
    ])

    if (messagesRes.data) setMessages(messagesRes.data)
    if (usersRes.data) setUsers(usersRes.data)
    
    setIsLoading(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentUserId) return
    setIsSending(true)

    try {
      const payload = {
        sender_id: currentUserId,
        recipient_type: formData.recipient_type,
        recipient_id: formData.recipient_type === "individual" ? formData.recipient_id : null,
        subject: formData.subject,
        content: formData.content,
        is_read: false,
      }

      const { error } = await supabase.from("messages").insert(payload)
      
      if (error) {
        console.error("Error sending message:", error)
      } else {
        setIsDialogOpen(false)
        setFormData({ recipient_type: "all", recipient_id: "", subject: "", content: "" })
        fetchData()
      }
    } catch (error) {
      console.error("Error sending message:", error)
    } finally {
      setIsSending(false)
    }
  }

  const handleDelete = async (messageId: string) => {
    if (!confirm("Are you sure you want to delete this message?")) return

    await supabase.from("messages").delete().eq("id", messageId)
    fetchData()
  }

  const getRecipientLabel = (message: Message) => {
    if (message.recipient_type === "all") {
      return "All Users"
    } else if (message.recipient_type === "teacher") {
      return "All Teachers"
    } else if (message.recipient_type === "student") {
      return "All Students"
    } else if (message.recipient_type === "individual" && message.recipient_id) {
      const user = users.find(u => u.id === message.recipient_id)
      return user?.full_name || "Unknown User"
    }
    return "Unknown"
  }

  const getRecipientBadge = (type: string) => {
    const colors: Record<string, string> = {
      all: "bg-blue-100 text-blue-800",
      teacher: "bg-green-100 text-green-800",
      student: "bg-orange-100 text-orange-800",
      individual: "bg-purple-100 text-purple-800",
    }
    const labels: Record<string, string> = {
      all: "Everyone",
      teacher: "Teachers",
      student: "Students",
      individual: "Individual",
    }
    return (
      <Badge className={`${colors[type] || "bg-gray-100 text-gray-800"} hover:${colors[type] || "bg-gray-100"}`}>
        {labels[type] || type}
      </Badge>
    )
  }

  const filteredMessages = messages.filter(msg => {
    if (filterType === "all") return true
    return msg.recipient_type === filterType
  })

  const teachers = users.filter(u => u.role === "teacher")
  const students = users.filter(u => u.role === "student")

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Messages</h2>
          <p className="text-muted-foreground">Send messages to teachers, students, or all users</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open)
          if (!open) {
            setFormData({ recipient_type: "all", recipient_id: "", subject: "", content: "" })
          }
        }}>
          <DialogTrigger asChild>
            <Button className="bg-primary hover:bg-primary/90">
              <Plus className="mr-2 h-4 w-4" />
              New Message
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Send New Message</DialogTitle>
              <DialogDescription>
                Compose and send a message to your school community
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit}>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="recipient_type">Send To *</Label>
                  <Select
                    value={formData.recipient_type}
                    onValueChange={(value) => setFormData({ ...formData, recipient_type: value, recipient_id: "" })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select recipients" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Users</SelectItem>
                      <SelectItem value="teacher">All Teachers</SelectItem>
                      <SelectItem value="student">All Students</SelectItem>
                      <SelectItem value="individual">Specific Person</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {formData.recipient_type === "individual" && (
                  <div className="space-y-2">
                    <Label htmlFor="recipient_id">Select Recipient *</Label>
                    <Select
                      value={formData.recipient_id}
                      onValueChange={(value) => setFormData({ ...formData, recipient_id: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choose a person" />
                      </SelectTrigger>
                      <SelectContent>
                        {teachers.length > 0 && (
                          <>
                            <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Teachers</div>
                            {teachers.map((teacher) => (
                              <SelectItem key={teacher.id} value={teacher.id}>
                                {teacher.full_name} ({teacher.email})
                              </SelectItem>
                            ))}
                          </>
                        )}
                        {students.length > 0 && (
                          <>
                            <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Students</div>
                            {students.map((student) => (
                              <SelectItem key={student.id} value={student.id}>
                                {student.full_name} ({student.email})
                              </SelectItem>
                            ))}
                          </>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="subject">Subject *</Label>
                  <Input
                    id="subject"
                    placeholder="Message subject"
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="content">Message *</Label>
                  <Textarea
                    id="content"
                    placeholder="Write your message here..."
                    value={formData.content}
                    onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                    required
                    rows={6}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button 
                  type="submit" 
                  disabled={isSending || (formData.recipient_type === "individual" && !formData.recipient_id)}
                >
                  {isSending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send className="mr-2 h-4 w-4" />
                      Send Message
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* View Message Dialog */}
      <Dialog open={!!viewingMessage} onOpenChange={(open) => !open && setViewingMessage(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{viewingMessage?.subject}</DialogTitle>
            <DialogDescription>
              Sent to: {viewingMessage && getRecipientLabel(viewingMessage)} | {viewingMessage && new Date(viewingMessage.created_at).toLocaleString()}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="prose prose-sm max-w-none">
              <p className="whitespace-pre-wrap">{viewingMessage?.content}</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-primary/10">
                <Mail className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Messages</p>
                <p className="text-2xl font-bold">{messages.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-blue-100">
                <Users className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">To All Users</p>
                <p className="text-2xl font-bold">{messages.filter(m => m.recipient_type === "all").length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-green-100">
                <GraduationCap className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">To Teachers</p>
                <p className="text-2xl font-bold">{messages.filter(m => m.recipient_type === "teacher").length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-orange-100">
                <Inbox className="h-6 w-6 text-orange-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">To Students</p>
                <p className="text-2xl font-bold">{messages.filter(m => m.recipient_type === "student").length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <CardTitle>Sent Messages</CardTitle>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="Filter by recipient" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Messages</SelectItem>
                <SelectItem value="teacher">To Teachers</SelectItem>
                <SelectItem value="student">To Students</SelectItem>
                <SelectItem value="individual">To Individuals</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filteredMessages.length === 0 ? (
            <div className="text-center py-12">
              <Mail className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium text-foreground mb-2">No messages yet</h3>
              <p className="text-muted-foreground mb-4">Send your first message to communicate with your school community</p>
              <Button onClick={() => setIsDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                New Message
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredMessages.map((message) => (
                <div 
                  key={message.id} 
                  className="border rounded-lg p-4 hover:bg-muted/30 transition-colors"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <h4 className="font-semibold">{message.subject}</h4>
                        {getRecipientBadge(message.recipient_type)}
                      </div>
                      <p className="text-sm text-muted-foreground mb-1">
                        To: {getRecipientLabel(message)}
                      </p>
                      <p className="text-muted-foreground line-clamp-2 text-sm mb-2">{message.content}</p>
                      <p className="text-xs text-muted-foreground">
                        Sent: {new Date(message.created_at).toLocaleString()}
                      </p>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setViewingMessage(message)}>
                          <Eye className="mr-2 h-4 w-4" />
                          View Full Message
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          onClick={() => handleDelete(message.id)}
                          className="text-destructive focus:text-destructive"
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
