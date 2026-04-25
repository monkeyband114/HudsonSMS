"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Badge } from "@/components/ui/badge"
import { 
  Plus, 
  Search, 
  MoreHorizontal, 
  Pencil, 
  Trash2, 
  Eye,
  UserCheck,
  UserX,
  Loader2,
  Users,
  Upload,
  ArrowUpDown,
  Printer,
  DollarSign,
  CircleDollarSign,
} from "lucide-react"
import { useSearchParams } from "next/navigation"
import BulkImportDialog from "@/components/admin/bulk-import-dialog"
import FeeStatusToggle from "@/components/common/FeeStatusToggle"
import type { FeeStatus } from "@/lib/supabase/fees"

interface Student {
  id: string
  full_name: string
  email: string
  phone: string | null
  admission_number: string | null
  student_id?: string
  account_status: string
  created_at: string
  fee_status: FeeStatus
}

const Loading = () => null

export default function StudentsPage() {
  const [students, setStudents] = useState<Student[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [feeFilter, setFeeFilter] = useState<string>("all")
  const [sortBy, setSortBy] = useState<"name" | "student_id" | "created_at">("name")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc")
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false)
  const searchParams = useSearchParams()

  const supabase = createClient()

  useEffect(() => {
    fetchStudents()
  }, [])

  const fetchStudents = async () => {
    setIsLoading(true)
    try {
      const response = await fetch("/api/admin/students")
      const result = await response.json()
      if (!response.ok) {
        console.error("[v0] Error fetching students:", result.error)
      } else {
        setStudents(result.students || [])
      }
    } catch (error) {
      console.error("[v0] Error fetching students:", error)
    }
    setIsLoading(false)
  }

  const updateStudentStatus = async (studentId: string, newStatus: string) => {
    const { error } = await supabase
      .from("users")
      .update({ account_status: newStatus })
      .eq("id", studentId)

    if (error) {
      console.error("Error updating status:", error)
    } else {
      fetchStudents()
    }
  }

  const deleteStudent = async (studentId: string) => {
    if (!confirm("Are you sure you want to delete this student? This action cannot be undone and will remove all associated data.")) {
      return
    }

    try {
      const response = await fetch("/api/admin/delete-user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ userId: studentId }),
      })

      const result = await response.json()

      if (!response.ok) {
        console.error("Error deleting student:", result.error)
        alert(`Failed to delete student: ${result.error}`)
        return
      }

      if (result.warning) {
        console.warn(result.warning)
      }

      fetchStudents()
    } catch (error) {
      console.error("Error deleting student:", error)
      alert("An error occurred while deleting the student")
    }
  }

  const filteredStudents = students
    .filter((student) => {
      const matchesSearch =
        student.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (student.email ?? "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (student.student_id ?? "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (student.admission_number ?? "").toLowerCase().includes(searchQuery.toLowerCase())
      const matchesStatus = statusFilter === "all" || student.account_status === statusFilter
      const matchesFee = feeFilter === "all" || student.fee_status === feeFilter
      return matchesSearch && matchesStatus && matchesFee
    })
    .sort((a, b) => {
      let valA = ""
      let valB = ""
      if (sortBy === "name") {
        valA = (a.full_name ?? "").toLowerCase()
        valB = (b.full_name ?? "").toLowerCase()
      } else if (sortBy === "student_id") {
        valA = (a.student_id ?? a.admission_number ?? "").toLowerCase()
        valB = (b.student_id ?? b.admission_number ?? "").toLowerCase()
      } else {
        valA = a.created_at ?? ""
        valB = b.created_at ?? ""
      }
      if (valA < valB) return sortDir === "asc" ? -1 : 1
      if (valA > valB) return sortDir === "asc" ? 1 : -1
      return 0
    })

  const handleSort = (field: "name" | "student_id" | "created_at") => {
    if (sortBy === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"))
    } else {
      setSortBy(field)
      setSortDir("asc")
    }
  }

  const handlePrint = () => {
    const printWindow = window.open("", "_blank", "width=900,height=700")
    if (!printWindow) return
    const rows = filteredStudents
      .map(
        (s, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>${s.full_name ?? "-"}</td>
          <td>${s.student_id ?? s.admission_number ?? "-"}</td>
          <td>firststep123</td>
        </tr>`
      )
      .join("")
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Student Credentials — First Step Nursery/Primary School</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 32px; color: #111; }
            h1 { font-size: 18px; text-align: center; margin-bottom: 4px; }
            p.sub { font-size: 13px; text-align: center; color: #555; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; }
            th { background: #1a3a5c; color: #fff; padding: 8px 10px; text-align: left; }
            td { padding: 7px 10px; border-bottom: 1px solid #ddd; }
            tr:nth-child(even) td { background: #f5f7fa; }
            @media print { button { display: none; } }
          </style>
        </head>
        <body>
          <h1>FIRST STEP NURSERY/PRIMARY SCHOOL, OREROKPE</h1>
          <p class="sub">Student Login Credentials &nbsp;|&nbsp; Total: ${filteredStudents.length} students</p>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Full Name</th>
                <th>Student ID</th>
                <th>Default Password</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </body>
      </html>
    `)
    printWindow.document.close()
    printWindow.focus()
    setTimeout(() => printWindow.print(), 400)
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Active</Badge>
      case "pending":
        return <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100">Pending</Badge>
      case "suspended":
        return <Badge className="bg-red-100 text-red-800 hover:bg-red-100">Suspended</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Students</h2>
          <p className="text-muted-foreground">Manage student accounts and enrollment</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setIsBulkImportOpen(true)} className="gap-2">
            <Upload className="h-4 w-4" />
            Bulk Import
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-2">
                <ArrowUpDown className="h-4 w-4" />
                Sort{sortBy !== "name" || sortDir !== "asc" ? ` (${sortBy === "student_id" ? "ID" : sortBy === "created_at" ? "Date" : "Name"} ${sortDir === "asc" ? "A-Z" : "Z-A"})` : ""}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => handleSort("name")}>
                Name {sortBy === "name" ? (sortDir === "asc" ? "A-Z ✓" : "Z-A ✓") : ""}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleSort("student_id")}>
                Student ID {sortBy === "student_id" ? (sortDir === "asc" ? "A-Z ✓" : "Z-A ✓") : ""}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleSort("created_at")}>
                Date Created {sortBy === "created_at" ? (sortDir === "asc" ? "Oldest ✓" : "Newest ✓") : ""}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" onClick={handlePrint} className="gap-2">
            <Printer className="h-4 w-4" />
            Print
          </Button>
          <Link href="/admin/students/new">
            <Button className="bg-primary hover:bg-primary/90">
              <Plus className="mr-2 h-4 w-4" />
              Add Student
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-primary/10">
                <Users className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Students</p>
                <p className="text-2xl font-bold">{students.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-green-100">
                <UserCheck className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Active</p>
                <p className="text-2xl font-bold">
                  {students.filter(s => s.account_status === "active").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-yellow-100">
                <UserX className="h-6 w-6 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Pending Approval</p>
                <p className="text-2xl font-bold">
                  {students.filter(s => s.account_status === "pending").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-emerald-100">
                <DollarSign className="h-6 w-6 text-emerald-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Fees Paid</p>
                <p className="text-2xl font-bold">
                  {students.filter(s => s.fee_status === "paid").length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-red-100">
                <CircleDollarSign className="h-6 w-6 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Fees Unpaid</p>
                <p className="text-2xl font-bold">
                  {students.filter(s => s.fee_status === "unpaid" || !s.fee_status).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Student List</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, email, or student ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 border border-input rounded-md bg-background text-sm"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="suspended">Suspended</option>
            </select>
            <select
              value={feeFilter}
              onChange={(e) => setFeeFilter(e.target.value)}
              className="px-3 py-2 border border-input rounded-md bg-background text-sm"
            >
              <option value="all">All Fees</option>
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
            </select>
          </div>

          {/* Table */}
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="text-center py-12">
              <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium text-foreground mb-2">No students found</h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery || statusFilter !== "all" 
                  ? "Try adjusting your search or filter criteria"
                  : "Get started by adding your first student"}
              </p>
              {!searchQuery && statusFilter === "all" && (
                <Link href="/admin/students/new">
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    Add Student
                  </Button>
                </Link>
              )}
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Student ID</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Fees</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStudents.map((student) => (
                    <TableRow key={student.id}>
                      <TableCell className="font-medium">{student.full_name}</TableCell>
                      <TableCell className="font-mono text-sm">{student.student_id || student.admission_number || "-"}</TableCell>
                      <TableCell>{student.email || "-"}</TableCell>
                      <TableCell>{student.phone || "-"}</TableCell>
                      <TableCell>{getStatusBadge(student.account_status)}</TableCell>
                      <TableCell>
                        <FeeStatusToggle
                          studentId={student.id}
                          initialStatus={student.fee_status ?? "unpaid"}
                          onStatusChange={(s) => {
                            setStudents(prev =>
                              prev.map(st => st.id === student.id ? { ...st, fee_status: s } : st)
                            )
                          }}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link href={`/admin/students/${student.id}`}>
                                <Eye className="mr-2 h-4 w-4" />
                                View Details
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <Link href={`/admin/students/${student.id}/edit`}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Edit
                              </Link>
                            </DropdownMenuItem>
                            {student.account_status === "pending" && (
                              <DropdownMenuItem onClick={() => updateStudentStatus(student.id, "active")}>
                                <UserCheck className="mr-2 h-4 w-4" />
                                Approve
                              </DropdownMenuItem>
                            )}
                            {student.account_status === "active" && (
                              <DropdownMenuItem onClick={() => updateStudentStatus(student.id, "suspended")}>
                                <UserX className="mr-2 h-4 w-4" />
                                Suspend
                              </DropdownMenuItem>
                            )}
                            {student.account_status === "suspended" && (
                              <DropdownMenuItem onClick={() => updateStudentStatus(student.id, "active")}>
                                <UserCheck className="mr-2 h-4 w-4" />
                                Reactivate
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem 
                              onClick={() => deleteStudent(student.id)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <BulkImportDialog 
        isOpen={isBulkImportOpen} 
        onClose={() => setIsBulkImportOpen(false)} 
        onSuccess={fetchStudents}
      />
    </div>
  )
}
