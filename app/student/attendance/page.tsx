"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { createClient } from "@/lib/supabase/client"
import { Calendar, CheckCircle, XCircle, Loader2, Sun, Moon } from "lucide-react"

interface AttendanceRecord {
  id: string
  date: string
  morning_status: "present" | "absent" | null
  afternoon_status: "present" | "absent" | null
  remarks: string | null
}

interface Session {
  id: string
  session_name: string
  term: string
  is_active: boolean
}

export default function StudentAttendancePage() {
  const [selectedMonth, setSelectedMonth] = useState<string>("")
  const [loading, setLoading] = useState(true)
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([])
  const [currentSession, setCurrentSession] = useState<Session | null>(null)
  const [availableMonths, setAvailableMonths] = useState<{ value: string; label: string }[]>([])

  const supabase = createClient()

  useEffect(() => {
    fetchData()
  }, [])

  useEffect(() => {
    if (selectedMonth && currentSession) {
      fetchAttendanceForMonth()
    }
  }, [selectedMonth, currentSession])

  const fetchData = async () => {
    setLoading(true)
    
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setLoading(false)
      return
    }

    // Fetch active session
    const { data: session } = await supabase
      .from("academic_sessions")
      .select("*")
      .eq("is_active", true)
      .single()

    if (session) {
      setCurrentSession(session)
    }

    // Generate available months for the current year
    const now = new Date()
    const months: { value: string; label: string }[] = []
    for (let i = 0; i < 12; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const monthValue = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
      const monthLabel = date.toLocaleDateString("en-US", { month: "long", year: "numeric" })
      months.push({ value: monthValue, label: monthLabel })
    }
    setAvailableMonths(months)
    setSelectedMonth(months[0]?.value || "")
    
    setLoading(false)
  }

  const fetchAttendanceForMonth = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user || !selectedMonth || !currentSession) return

    const [year, month] = selectedMonth.split("-")
    const startDate = `${year}-${month}-01`
    const endDate = new Date(parseInt(year), parseInt(month), 0).toISOString().split("T")[0]

    const { data, error } = await supabase
      .from("attendance")
      .select("id, date, morning_status, afternoon_status, remarks")
      .eq("student_id", user.id)
      .eq("session_id", currentSession.id)
      .gte("date", startDate)
      .lte("date", endDate)
      .order("date", { ascending: false })

    if (!error && data) {
      setAttendanceRecords(data)
    }
  }

  // Calculate statistics
  const stats = {
    totalDays: attendanceRecords.length,
    morningPresent: attendanceRecords.filter(r => r.morning_status === "present").length,
    morningAbsent: attendanceRecords.filter(r => r.morning_status === "absent").length,
    afternoonPresent: attendanceRecords.filter(r => r.afternoon_status === "present").length,
    afternoonAbsent: attendanceRecords.filter(r => r.afternoon_status === "absent").length,
  }

  // Calculate overall attendance percentage
  const totalPossible = stats.totalDays * 2 // morning + afternoon
  const totalPresent = stats.morningPresent + stats.afternoonPresent
  const attendancePercentage = totalPossible > 0 ? Math.round((totalPresent / totalPossible) * 100) : 0

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return {
      day: date.toLocaleDateString("en-US", { weekday: "short" }),
      date: date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    }
  }

  const getStatusBadge = (status: "present" | "absent" | null, period: "morning" | "afternoon") => {
    const icon = period === "morning" ? <Sun className="h-3 w-3 mr-1" /> : <Moon className="h-3 w-3 mr-1" />
    
    switch (status) {
      case "present":
        return (
          <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 gap-1">
            {icon}
            Present
          </Badge>
        )
      case "absent":
        return (
          <Badge className="bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 gap-1">
            {icon}
            Absent
          </Badge>
        )
      default:
        return (
          <Badge variant="outline" className="gap-1 text-muted-foreground">
            {icon}
            Not Marked
          </Badge>
        )
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">My Attendance</h1>
          <p className="text-muted-foreground">
            Track your attendance records
            {currentSession && (
              <span className="ml-2 text-primary">
                ({currentSession.session_name} - {currentSession.term} Term)
              </span>
            )}
          </p>
        </div>
        <Select value={selectedMonth} onValueChange={setSelectedMonth}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Select month" />
          </SelectTrigger>
          <SelectContent>
            {availableMonths.map((month) => (
              <SelectItem key={month.value} value={month.value}>
                {month.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Overall Attendance Rate */}
        <Card className="md:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Overall Attendance
            </CardTitle>
            <Calendar className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{attendancePercentage}%</div>
            <div className="mt-2 h-2 w-full bg-muted rounded-full overflow-hidden">
              <div 
                className={`h-full rounded-full transition-all ${
                  attendancePercentage >= 75 ? "bg-green-500" : 
                  attendancePercentage >= 50 ? "bg-yellow-500" : "bg-red-500"
                }`}
                style={{ width: `${attendancePercentage}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {stats.totalDays} days recorded this month
            </p>
          </CardContent>
        </Card>

        {/* Morning Stats */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Sun className="h-4 w-4 text-amber-500" />
              Morning Session
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">{stats.morningPresent}</div>
                <p className="text-xs text-muted-foreground">Present</p>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">{stats.morningAbsent}</div>
                <p className="text-xs text-muted-foreground">Absent</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Afternoon Stats */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Moon className="h-4 w-4 text-blue-500" />
              Afternoon Session
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">{stats.afternoonPresent}</div>
                <p className="text-xs text-muted-foreground">Present</p>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">{stats.afternoonAbsent}</div>
                <p className="text-xs text-muted-foreground">Absent</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Attendance Records */}
      <Card>
        <CardHeader>
          <CardTitle>Attendance Records</CardTitle>
          <CardDescription>Daily attendance for the selected month</CardDescription>
        </CardHeader>
        <CardContent>
          {attendanceRecords.length === 0 ? (
            <div className="text-center py-12">
              <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium text-foreground mb-2">No Records Found</h3>
              <p className="text-muted-foreground">
                No attendance records found for the selected month.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {attendanceRecords.map((record) => {
                const { day, date } = formatDate(record.date)
                return (
                  <div
                    key={record.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-lg border bg-background hover:bg-muted/50 transition-colors gap-3"
                  >
                    <div className="flex items-center gap-4">
                      <div className="text-center min-w-[60px]">
                        <p className="font-semibold text-foreground">{day}</p>
                        <p className="text-xs text-muted-foreground">{date}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {getStatusBadge(record.morning_status, "morning")}
                      {getStatusBadge(record.afternoon_status, "afternoon")}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Attendance Key */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Attendance Key</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Sun className="h-4 w-4 text-amber-500" />
                <span className="font-medium">Morning Session</span>
                <span className="text-muted-foreground">- First half of the school day</span>
              </div>
              <div className="flex items-center gap-2">
                <Moon className="h-4 w-4 text-blue-500" />
                <span className="font-medium">Afternoon Session</span>
                <span className="text-muted-foreground">- Second half of the school day</span>
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <span className="text-muted-foreground">Present - Attended the session</span>
              </div>
              <div className="flex items-center gap-2">
                <XCircle className="h-4 w-4 text-red-600" />
                <span className="text-muted-foreground">Absent - Did not attend</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
