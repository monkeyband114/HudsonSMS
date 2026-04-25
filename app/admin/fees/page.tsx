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
import { 
  Plus, 
  Pencil, 
  Trash2,
  Loader2,
  DollarSign
} from "lucide-react"

interface Fee {
  id: string
  class_id: string
  academic_session_id: string
  fee_type: string
  amount: number
  description: string | null
  created_at: string
}

interface Class {
  id: string
  class_name: string
}

interface AcademicSession {
  id: string
  session_name: string
  term: string
  is_active: boolean
}

const FEE_TYPES = [
  { value: "tuition", label: "Tuition" },
  { value: "books", label: "Books & Materials" },
  { value: "uniform", label: "Uniform" },
  { value: "examination", label: "Examination" },
  { value: "transport", label: "Transport" },
  { value: "excursion", label: "Excursion" },
  { value: "other", label: "Other" },
]

export default function FeesPage() {
  const [fees, setFees] = useState<Fee[]>([])
  const [classes, setClasses] = useState<Class[]>([])
  const [sessions, setSessions] = useState<AcademicSession[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingFee, setEditingFee] = useState<Fee | null>(null)
  const [formData, setFormData] = useState({
    class_id: "",
    academic_session_id: "",
    fee_type: "tuition",
    amount: "",
    description: "",
  })
  const [isSaving, setIsSaving] = useState(false)
  const [filterClass, setFilterClass] = useState<string>("all")
  const [filterSession, setFilterSession] = useState<string>("all")

  const supabase = createClient()

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    setIsLoading(true)
    
    const [feesRes, classesRes, sessionsRes] = await Promise.all([
      supabase.from("fees").select("*").order("created_at", { ascending: false }),
      supabase.from("classes").select("id, class_name").order("class_name"),
      supabase.from("academic_sessions").select("*").order("session_name", { ascending: false })
    ])

    if (feesRes.data) setFees(feesRes.data)
    if (classesRes.data) setClasses(classesRes.data)
    if (sessionsRes.data) {
      setSessions(sessionsRes.data)
      // Set default session to active one
      const activeSession = sessionsRes.data.find((s: AcademicSession) => s.is_active)
      if (activeSession && !filterSession) {
        setFilterSession(activeSession.id)
      }
    }
    
    setIsLoading(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)

    try {
      const payload = {
        class_id: formData.class_id,
        academic_session_id: formData.academic_session_id,
        fee_type: formData.fee_type,
        amount: parseFloat(formData.amount),
        description: formData.description || null,
      }

      if (editingFee) {
        await supabase.from("fees").update(payload).eq("id", editingFee.id)
      } else {
        await supabase.from("fees").insert(payload)
      }
      
      setIsDialogOpen(false)
      setEditingFee(null)
      setFormData({ class_id: "", academic_session_id: "", fee_type: "tuition", amount: "", description: "" })
      fetchData()
    } catch (error) {
      console.error("Error saving fee:", error)
    } finally {
      setIsSaving(false)
    }
  }

  const handleEdit = (fee: Fee) => {
    setEditingFee(fee)
    setFormData({
      class_id: fee.class_id,
      academic_session_id: fee.academic_session_id,
      fee_type: fee.fee_type,
      amount: fee.amount.toString(),
      description: fee.description || "",
    })
    setIsDialogOpen(true)
  }

  const handleDelete = async (feeId: string) => {
    if (!confirm("Are you sure you want to delete this fee?")) return

    await supabase.from("fees").delete().eq("id", feeId)
    fetchData()
  }

  const getClassName = (classId: string) => {
    const cls = classes.find(c => c.id === classId)
    return cls?.class_name || "Unknown"
  }

  const getSessionName = (sessionId: string) => {
    const session = sessions.find(s => s.id === sessionId)
    return session ? `${session.session_name} - ${session.term} Term` : "Unknown"
  }

  const filteredFees = fees.filter(fee => {
    const matchesClass = filterClass === "all" || fee.class_id === filterClass
    const matchesSession = filterSession === "all" || fee.academic_session_id === filterSession
    return matchesClass && matchesSession
  })

  const totalAmount = filteredFees.reduce((sum, fee) => sum + fee.amount, 0)

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Fee Management</h2>
          <p className="text-muted-foreground">Set and manage school fees per class and session</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open)
          if (!open) {
            setEditingFee(null)
            setFormData({ class_id: "", academic_session_id: "", fee_type: "tuition", amount: "", description: "" })
          }
        }}>
          <DialogTrigger asChild>
            <Button className="bg-primary hover:bg-primary/90">
              <Plus className="mr-2 h-4 w-4" />
              Add Fee
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingFee ? "Edit Fee" : "Add New Fee"}</DialogTitle>
              <DialogDescription>
                {editingFee ? "Update the fee details" : "Add a new fee for a class"}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit}>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="class_id">Class *</Label>
                  <Select
                    value={formData.class_id}
                    onValueChange={(value) => setFormData({ ...formData, class_id: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select class" />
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
                <div className="space-y-2">
                  <Label htmlFor="academic_session_id">Session *</Label>
                  <Select
                    value={formData.academic_session_id}
                    onValueChange={(value) => setFormData({ ...formData, academic_session_id: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select session" />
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
                <div className="space-y-2">
                  <Label htmlFor="fee_type">Fee Type *</Label>
                  <Select
                    value={formData.fee_type}
                    onValueChange={(value) => setFormData({ ...formData, fee_type: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select fee type" />
                    </SelectTrigger>
                    <SelectContent>
                      {FEE_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="amount">Amount (NGN) *</Label>
                  <Input
                    id="amount"
                    type="number"
                    placeholder="e.g., 50000"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    required
                    min="0"
                    step="0.01"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    placeholder="Additional details about this fee"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button type="submit" disabled={isSaving || !formData.class_id || !formData.academic_session_id}>
                  {isSaving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : editingFee ? "Update Fee" : "Add Fee"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Summary Card */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-green-100">
              <DollarSign className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Fees (Filtered)</p>
              <p className="text-2xl font-bold">NGN {totalAmount.toLocaleString()}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Fee Structure</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <Select value={filterClass} onValueChange={setFilterClass}>
              <SelectTrigger className="w-full sm:w-[200px]">
                <SelectValue placeholder="Filter by class" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {classes.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id}>
                    {cls.class_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterSession} onValueChange={setFilterSession}>
              <SelectTrigger className="w-full sm:w-[250px]">
                <SelectValue placeholder="Filter by session" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sessions</SelectItem>
                {sessions.map((session) => (
                  <SelectItem key={session.id} value={session.id}>
                    {session.session_name} - {session.term} Term
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Table */}
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filteredFees.length === 0 ? (
            <div className="text-center py-12">
              <DollarSign className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium text-foreground mb-2">No fees found</h3>
              <p className="text-muted-foreground mb-4">Add fees for different classes and sessions</p>
              <Button onClick={() => setIsDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Fee
              </Button>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Class</TableHead>
                    <TableHead>Session</TableHead>
                    <TableHead>Fee Type</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredFees.map((fee) => (
                    <TableRow key={fee.id}>
                      <TableCell className="font-medium">{getClassName(fee.class_id)}</TableCell>
                      <TableCell>{getSessionName(fee.academic_session_id)}</TableCell>
                      <TableCell className="capitalize">{fee.fee_type}</TableCell>
                      <TableCell>NGN {fee.amount.toLocaleString()}</TableCell>
                      <TableCell className="max-w-[200px] truncate">{fee.description || "-"}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="ghost" size="icon" onClick={() => handleEdit(fee)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={() => handleDelete(fee.id)}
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
