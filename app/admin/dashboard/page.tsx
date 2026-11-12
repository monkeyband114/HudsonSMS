"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Users,
  GraduationCap,
  BookOpen,
  TrendingUp,
  Clock,
  Bell,
  CheckCircle,
  XCircle,
  Loader2,
  UserCheck,
  Link2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"
import Link from "next/link"
import { PasswordResetRequestsPanel } from "@/components/admin/PasswordResetRequestsPanel"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend,
} from "recharts"

interface PendingUser {
  id: string
  full_name: string
  email: string
  role: string
  created_at: string
}

interface DashboardStats {
  totalStudents: number
  totalTeachers: number
  totalClasses: number
  pendingAccounts: number
  totalAssignments: number
}

interface ClassEnrollment {
  class_name: string
  student_count: number
}

interface MonthlyRegistration {
  month: string
  students: number
  teachers: number
}

interface CalendarEvent {
  date: Date
  title: string
  type: "session" | "event" | "deadline"
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats>({
    totalStudents: 0,
    totalTeachers: 0,
    totalClasses: 0,
    pendingAccounts: 0,
    totalAssignments: 0,
  })
  const [pendingUsers, setPendingUsers] = useState<PendingUser[]>([])
  const [loading, setLoading] = useState(true)
  const [processingId, setProcessingId] = useState<string | null>(null)
  const [adminName, setAdminName] = useState("Admin")
  const [classEnrollments, setClassEnrollments] = useState<ClassEnrollment[]>([])
  const [monthlyRegistrations, setMonthlyRegistrations] = useState<MonthlyRegistration[]>([])
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([])
  
  const supabase = createClient()

  // Chart colors - computed in JS, not CSS variables
  const COLORS = ["#3b82f6", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"]

  useEffect(() => {
    fetchDashboardData()
  }, [])

  async function fetchDashboardData() {
    try {
      // Get current user
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (user?.user_metadata?.full_name) {
        setAdminName(user.user_metadata.full_name)
      }

      // Fetch counts
      const [studentsResult, teachersResult, classesResult, pendingResult, assignmentsResult] = await Promise.all([
        supabase.from("users").select("id", { count: "exact", head: true }).eq("role", "student"),
        supabase.from("users").select("id", { count: "exact", head: true }).eq("role", "teacher"),
        supabase.from("classes").select("id", { count: "exact", head: true }),
        supabase
          .from("users")
          .select("id, full_name, email, role, created_at")
          .eq("account_status", "pending")
          .order("created_at", { ascending: false })
          .limit(10),
        supabase.from("teacher_class_assignments").select("id", { count: "exact", head: true }),
      ])

      setStats({
        totalStudents: studentsResult.count || 0,
        totalTeachers: teachersResult.count || 0,
        totalClasses: classesResult.count || 0,
        pendingAccounts: pendingResult.data?.length || 0,
        totalAssignments: assignmentsResult.count || 0,
      })

      setPendingUsers(pendingResult.data || [])

      // Fetch class enrollments for chart
      const { data: classes } = await supabase
        .from("classes")
        .select("id, class_name")
        .order("class_name")

      if (classes) {
        const enrollmentPromises = classes.map(async (cls: { id: string; class_name: string }) => {
          const { count } = await supabase
            .from("student_enrollments_v2")
            .select("*", { count: "exact", head: true })
            .eq("class_id", cls.id)
          return { class_name: cls.class_name, student_count: count || 0 }
        })
        const enrollments = await Promise.all(enrollmentPromises)
        setClassEnrollments(enrollments.filter(e => e.student_count > 0).slice(0, 8))
      }

      // Fetch monthly registration data
      const { data: allUsers } = await supabase
        .from("users")
        .select("role, created_at")
        .in("role", ["student", "teacher"])
        .order("created_at")

      if (allUsers) {
        const monthlyData: Record<string, { students: number; teachers: number }> = {}
        const now = new Date()
        // Get last 6 months
        for (let i = 5; i >= 0; i--) {
          const date = new Date(now.getFullYear(), now.getMonth() - i, 1)
          const monthKey = date.toLocaleDateString("en-US", { month: "short", year: "numeric" })
          monthlyData[monthKey] = { students: 0, teachers: 0 }
        }

        allUsers.forEach((user: { role: string; created_at: string }) => {
          const date = new Date(user.created_at)
          const monthKey = date.toLocaleDateString("en-US", { month: "short", year: "numeric" })
          if (monthlyData[monthKey]) {
            if (user.role === "student") monthlyData[monthKey].students++
            if (user.role === "teacher") monthlyData[monthKey].teachers++
          }
        })

        setMonthlyRegistrations(
          Object.entries(monthlyData).map(([month, data]) => ({
            month,
            students: data.students,
            teachers: data.teachers,
          }))
        )
      }

      // Fetch calendar events from sessions
      const { data: sessions } = await supabase
        .from("academic_sessions")
        .select("session_name, start_date, end_date")

      if (sessions) {
        const events: CalendarEvent[] = sessions.flatMap((s: { session_name: string; start_date: string | null; end_date: string | null }) => {
          const evts: CalendarEvent[] = []
          if (s.start_date) {
            evts.push({ date: new Date(s.start_date), title: `${s.session_name} Starts`, type: "session" })
          }
          if (s.end_date) {
            evts.push({ date: new Date(s.end_date), title: `${s.session_name} Ends`, type: "session" })
          }
          return evts
        })
        setCalendarEvents(events)
      }

    } catch (error) {
      console.error("Error fetching dashboard data:", error)
    } finally {
      setLoading(false)
    }
  }

  async function handleApprove(userId: string) {
    setProcessingId(userId)
    try {
      const { error } = await supabase
        .from("users")
        .update({ account_status: "active" })
        .eq("id", userId)

      if (error) throw error

      setPendingUsers((prev) => prev.filter((u) => u.id !== userId))
      setStats((prev) => ({ ...prev, pendingAccounts: prev.pendingAccounts - 1 }))
    } catch (error) {
      console.error("Error approving user:", error)
    } finally {
      setProcessingId(null)
    }
  }

  async function handleReject(userId: string) {
    setProcessingId(userId)
    try {
      const { error } = await supabase
        .from("users")
        .update({ account_status: "suspended" })
        .eq("id", userId)

      if (error) throw error

      setPendingUsers((prev) => prev.filter((u) => u.id !== userId))
      setStats((prev) => ({ ...prev, pendingAccounts: prev.pendingAccounts - 1 }))
    } catch (error) {
      console.error("Error rejecting user:", error)
    } finally {
      setProcessingId(null)
    }
  }

  // Calendar functions
  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear()
    const month = date.getMonth()
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    const daysInMonth = lastDay.getDate()
    const startingDay = firstDay.getDay()
    return { daysInMonth, startingDay }
  }

  const getEventsForDate = (day: number) => {
    return calendarEvents.filter((event) => {
      const eventDate = new Date(event.date)
      return (
        eventDate.getDate() === day &&
        eventDate.getMonth() === currentMonth.getMonth() &&
        eventDate.getFullYear() === currentMonth.getFullYear()
      )
    })
  }

  const renderCalendar = () => {
    const { daysInMonth, startingDay } = getDaysInMonth(currentMonth)
    const days = []
    const today = new Date()

    // Empty cells for days before the first of the month
    for (let i = 0; i < startingDay; i++) {
      days.push(<div key={`empty-${i}`} className="h-8 sm:h-10" />)
    }

    // Days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const isToday =
        day === today.getDate() &&
        currentMonth.getMonth() === today.getMonth() &&
        currentMonth.getFullYear() === today.getFullYear()
      const events = getEventsForDate(day)
      const hasEvent = events.length > 0

      days.push(
        <div
          key={day}
          className={`h-8 sm:h-10 flex flex-col items-center justify-center rounded-md text-sm relative cursor-pointer transition-colors
            ${isToday ? "bg-primary text-primary-foreground font-bold" : "hover:bg-muted"}
            ${hasEvent && !isToday ? "bg-blue-100 text-blue-800" : ""}
          `}
          title={events.map((e) => e.title).join(", ")}
        >
          {day}
          {hasEvent && (
            <div className="absolute bottom-0.5 w-1 h-1 rounded-full bg-primary" />
          )}
        </div>
      )
    }

    return days
  }

  const navigateMonth = (direction: "prev" | "next") => {
    setCurrentMonth((prev) => {
      const newDate = new Date(prev)
      if (direction === "prev") {
        newDate.setMonth(newDate.getMonth() - 1)
      } else {
        newDate.setMonth(newDate.getMonth() + 1)
      }
      return newDate
    })
  }

  // Role distribution for pie chart
  const roleDistribution = [
    { name: "Students", value: stats.totalStudents, color: "#3b82f6" },
    { name: "Teachers", value: stats.totalTeachers, color: "#22c55e" },
  ]

  const statCards = [
    {
      title: "Total Students",
      value: stats.totalStudents,
      icon: Users,
      color: "text-blue-600",
      bgColor: "bg-blue-100",
      href: "/admin/students",
    },
    {
      title: "Total Teachers",
      value: stats.totalTeachers,
      icon: GraduationCap,
      color: "text-green-600",
      bgColor: "bg-green-100",
      href: "/admin/teachers",
    },
    {
      title: "Active Classes",
      value: stats.totalClasses,
      icon: BookOpen,
      color: "text-purple-600",
      bgColor: "bg-purple-100",
      href: "/admin/classes",
    },
    {
      title: "Pending Accounts",
      value: stats.pendingAccounts,
      icon: UserCheck,
      color: "text-orange-600",
      bgColor: "bg-orange-100",
      href: "#pending-accounts",
    },
  ]

  const quickActions = [
    { title: "Add Student", href: "/admin/students/new", icon: Users },
    { title: "Add Teacher", href: "/admin/teachers/new", icon: GraduationCap },
    { title: "Manage Classes", href: "/admin/classes", icon: BookOpen },
    { title: "Assignments", href: "/admin/assignments", icon: Link2 },
    { title: "Announcements", href: "/admin/announcements", icon: Bell },
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Welcome Section */}
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-foreground">Welcome back, {adminName}!</h2>
        <p className="text-muted-foreground mt-1 text-sm sm:text-base">
          Here&apos;s an overview of your school&apos;s performance today.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
        {statCards.map((stat) => (
          <Link key={stat.title} href={stat.href}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
              <CardContent className="p-4 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-muted-foreground">{stat.title}</p>
                    <div className="flex items-baseline gap-2 mt-1 sm:mt-2">
                      <h3 className="text-2xl sm:text-3xl font-bold text-foreground">{stat.value}</h3>
                      {stat.title !== "Pending Accounts" && (
                        <span className="hidden sm:flex text-sm text-green-600 items-center">
                          <TrendingUp className="h-3 w-3 mr-1" />
                          Active
                        </span>
                      )}
                    </div>
                  </div>
                  <div className={`p-2 sm:p-3 rounded-lg ${stat.bgColor} self-start sm:self-auto`}>
                    <stat.icon className={`h-5 w-5 sm:h-6 sm:w-6 ${stat.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Registration Trends Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Registration Trends</CardTitle>
            <CardDescription>Monthly student and teacher registrations</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyRegistrations} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="students"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    dot={{ fill: "#3b82f6" }}
                    name="Students"
                  />
                  <Line
                    type="monotone"
                    dataKey="teachers"
                    stroke="#22c55e"
                    strokeWidth={2}
                    dot={{ fill: "#22c55e" }}
                    name="Teachers"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Class Enrollment Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Class Enrollments</CardTitle>
            <CardDescription>Students per class</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[280px]">
              {classEnrollments.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={classEnrollments} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="class_name" tick={{ fontSize: 10 }} className="text-muted-foreground" angle={-45} textAnchor="end" height={60} />
                    <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px",
                      }}
                    />
                    <Bar dataKey="student_count" name="Students" radius={[4, 4, 0, 0]}>
                      {classEnrollments.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  No enrollment data available
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Calendar and Distribution Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-lg">School Calendar</CardTitle>
              <CardDescription>Academic events and sessions</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" onClick={() => navigateMonth("prev")}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm font-medium min-w-[120px] text-center">
                {currentMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
              </span>
              <Button variant="outline" size="icon" onClick={() => navigateMonth("next")}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-1 mb-2">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div key={day} className="h-8 flex items-center justify-center text-xs font-medium text-muted-foreground">
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">{renderCalendar()}</div>
            
            {/* Upcoming Events */}
            <div className="mt-4 pt-4 border-t border-border">
              <h4 className="text-sm font-medium mb-2">Upcoming Events</h4>
              <div className="space-y-2">
                {calendarEvents
                  .filter((e) => new Date(e.date) >= new Date())
                  .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
                  .slice(0, 3)
                  .map((event, i) => (
                    <div key={i} className="flex items-center gap-3 text-sm">
                      <div className="w-2 h-2 rounded-full bg-primary" />
                      <span className="text-muted-foreground">
                        {new Date(event.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </span>
                      <span className="text-foreground">{event.title}</span>
                    </div>
                  ))}
                {calendarEvents.filter((e) => new Date(e.date) >= new Date()).length === 0 && (
                  <p className="text-sm text-muted-foreground">No upcoming events</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* User Distribution Pie Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">User Distribution</CardTitle>
            <CardDescription>Students vs Teachers</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={roleDistribution}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {roleDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-6 mt-4">
              {roleDistribution.map((item) => (
                <div key={item.name} className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-sm text-muted-foreground">{item.name}: {item.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pending Accounts Section */}
      {pendingUsers.length > 0 && (
        <Card id="pending-accounts">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <UserCheck className="h-5 w-5 text-orange-600" />
              Pending Account Approvals
              <Badge variant="secondary" className="ml-2">
                {pendingUsers.length}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {pendingUsers.map((user) => (
                <div
                  key={user.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg border border-border bg-card"
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-foreground truncate">{user.full_name}</p>
                    <p className="text-sm text-muted-foreground truncate">{user.email}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline" className="capitalize text-xs">
                        {user.role}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {new Date(user.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 bg-transparent"
                      onClick={() => handleReject(user.id)}
                      disabled={processingId === user.id}
                    >
                      {processingId === user.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <XCircle className="h-4 w-4 sm:mr-1" />
                          <span className="hidden sm:inline">Reject</span>
                        </>
                      )}
                    </Button>
                    <Button
                      size="sm"
                      className="bg-green-600 hover:bg-green-700"
                      onClick={() => handleApprove(user.id)}
                      disabled={processingId === user.id}
                    >
                      {processingId === user.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <CheckCircle className="h-4 w-4 sm:mr-1" />
                          <span className="hidden sm:inline">Approve</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Password Reset Requests Section */}
      <PasswordResetRequestsPanel />

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Activities */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Clock className="h-5 w-5 text-muted-foreground" />
              Recent Activities
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-3 rounded-lg bg-muted/50">
                <div className="p-2 rounded-full bg-green-100">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">New teacher registration</p>
                  <p className="text-xs text-muted-foreground">A new teacher account was created</p>
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap">Today</span>
              </div>
              <div className="flex items-center gap-4 p-3 rounded-lg bg-muted/50">
                <div className="p-2 rounded-full bg-blue-100">
                  <Users className="h-4 w-4 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">Student enrollment update</p>
                  <p className="text-xs text-muted-foreground">Class enrollments were updated</p>
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap">Yesterday</span>
              </div>
              <div className="flex items-center gap-4 p-3 rounded-lg bg-muted/50">
                <div className="p-2 rounded-full bg-purple-100">
                  <Bell className="h-4 w-4 text-purple-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">New announcement posted</p>
                  <p className="text-xs text-muted-foreground">School event notification sent</p>
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap">2 days ago</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-3">
              {quickActions.map((action) => (
                <Link key={action.title} href={action.href}>
                  <Button
                    variant="outline"
                    className="w-full justify-start h-auto py-3 hover:bg-muted"
                  >
                    <action.icon className="h-4 w-4 mr-2 flex-shrink-0" />
                    <span className="text-sm truncate">{action.title}</span>
                  </Button>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
