"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { createClient } from "@/lib/supabase/client"
import { Users, BookOpen, GraduationCap, Calendar, ClipboardList, FileText, Megaphone, X } from "lucide-react"

interface UserProfile {
  id: string
  full_name: string
  email: string
  role: string
  profile_photo_url: string | null
}

interface DashboardStats {
  assignedClasses: number
  assignedSubjects: number
  totalStudents: number
}

interface Announcement {
  id: string
  title: string
  content: string
  created_at: string
}

export default function TeacherDashboardPage() {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
  const [stats, setStats] = useState<DashboardStats>({
    assignedClasses: 0,
    assignedSubjects: 0,
    totalStudents: 0,
  })
  const [loading, setLoading] = useState(true)
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [showBanner, setShowBanner] = useState(true)

  useEffect(() => {
    async function fetchData() {
      const supabase = createClient()
      
      // Get current user
      const { data: { user } } = await supabase.auth.getUser()
      
      if (user) {
        // Get user profile
        const { data: profile } = await supabase
          .from("users")
          .select("*")
          .eq("id", user.id)
          .single()
        
        if (profile) {
          setUserProfile(profile)
        }

        // Get assigned classes count
        const { count: classCount } = await supabase
          .from("teacher_class_assignments")
          .select("*", { count: "exact", head: true })
          .eq("teacher_id", user.id)

        // Get assigned subjects count
        const { count: subjectCount } = await supabase
          .from("teacher_subject_assignments")
          .select("*", { count: "exact", head: true })
          .eq("teacher_id", user.id)

        // Get current session
        const { data: currentSession } = await supabase
          .from("academic_sessions")
          .select("id")
          .eq("is_active", true)
          .limit(1)
          .maybeSingle()

        // Get total students in assigned classes for current session
        let studentCount = 0
        if (currentSession) {
          const { data: assignments } = await supabase
            .from("teacher_class_assignments")
            .select("class_id")
            .eq("teacher_id", user.id)

          if (assignments && assignments.length > 0) {
            const classIds = assignments.map((a: { class_id: string }) => a.class_id)
            const { count } = await supabase
              .from("student_enrollments_v2")
              .select("*", { count: "exact", head: true })
              .in("class_id", classIds)
              .eq("session_id", currentSession.id)
            studentCount = count || 0
          }
        }

        setStats({
          assignedClasses: classCount || 0,
          assignedSubjects: subjectCount || 0,
          totalStudents: studentCount,
        })

        // Get announcements for banner
        const { data: announcementsData } = await supabase
          .from("announcements")
          .select("id, title, content, created_at")
          .eq("is_active", true)
          .or("target_audience.eq.all,target_audience.eq.teachers")
          .order("created_at", { ascending: false })
          .limit(3)

        if (announcementsData) {
          setAnnouncements(announcementsData)
        }
      }
      
      setLoading(false)
    }

    fetchData()
  }, [])

  const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return "Good Morning"
    if (hour < 17) return "Good Afternoon"
    return "Good Evening"
  }

  const quickActions = [
    {
      title: "Take Attendance",
      description: "Mark student attendance for today",
      icon: ClipboardList,
      href: "/teacher/attendance",
    },
    {
      title: "Enter Results",
      description: "Input student assessment scores",
      icon: FileText,
      href: "/teacher/results",
    },
    {
      title: "View Schedule",
      description: "Check your class timetable",
      icon: Calendar,
      href: "/teacher/schedule",
    },
  ]

  const upcomingTasks = [
    {
      title: "Submit Term Results",
      dueDate: "March 15, 2026",
      status: "pending",
    },
    {
      title: "Parent-Teacher Meeting",
      dueDate: "March 20, 2026",
      status: "upcoming",
    },
    {
      title: "Complete Attendance Register",
      dueDate: "Weekly",
      status: "recurring",
    },
  ]

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 bg-muted animate-pulse rounded" />
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <div className="h-4 w-24 bg-muted animate-pulse rounded" />
              </CardHeader>
              <CardContent>
                <div className="h-8 w-16 bg-muted animate-pulse rounded" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Announcement Banner */}
      {showBanner && announcements.length > 0 && (
        <div className="bg-sky-100 border border-sky-200 rounded-lg p-4 relative">
          <button
            onClick={() => setShowBanner(false)}
            className="absolute top-2 right-2 p-1 hover:bg-sky-200 rounded-full transition-colors"
            aria-label="Close announcement"
          >
            <X className="h-4 w-4 text-sky-700" />
          </button>
          <div className="flex items-start gap-3 pr-6">
            <div className="p-2 bg-sky-200 rounded-full flex-shrink-0">
              <Megaphone className="h-5 w-5 text-sky-700" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-sky-900 text-sm">
                {announcements[0].title}
              </h3>
              <p className="text-sky-800 text-sm mt-1 line-clamp-2">
                {announcements[0].content}
              </p>
              {announcements.length > 1 && (
                <p className="text-sky-600 text-xs mt-2">
                  +{announcements.length - 1} more announcement{announcements.length > 2 ? "s" : ""}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Welcome Section */}
      <div className="bg-gradient-to-r from-primary/10 to-accent/10 rounded-lg p-6">
        <h1 className="text-2xl font-bold text-foreground">
          {getGreeting()}, {userProfile?.full_name?.split(" ")[0] || "Teacher"}!
        </h1>
        <p className="text-muted-foreground mt-1">
          Welcome to your teaching portal. Here&apos;s an overview of your activities.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Assigned Classes
            </CardTitle>
            <Users className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{stats.assignedClasses}</div>
            <p className="text-xs text-muted-foreground mt-1">Classes under your care</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Assigned Subjects
            </CardTitle>
            <BookOpen className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{stats.assignedSubjects}</div>
            <p className="text-xs text-muted-foreground mt-1">Subjects you teach</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Students
            </CardTitle>
            <GraduationCap className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{stats.totalStudents}</div>
            <p className="text-xs text-muted-foreground mt-1">Students in your classes</p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions & Upcoming Tasks */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Common tasks you can perform</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {quickActions.map((action) => (
              <div
                key={action.title}
                className="flex items-center gap-4 p-4 rounded-lg border bg-background hover:bg-muted/50 transition-colors cursor-pointer"
              >
                <div className="p-2 rounded-lg bg-primary/10">
                  <action.icon className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1">
                  <h3 className="font-medium text-foreground">{action.title}</h3>
                  <p className="text-sm text-muted-foreground">{action.description}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Upcoming Tasks */}
        <Card>
          <CardHeader>
            <CardTitle>Upcoming Tasks</CardTitle>
            <CardDescription>Your pending activities and deadlines</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {upcomingTasks.map((task) => (
              <div
                key={task.title}
                className="flex items-center justify-between p-4 rounded-lg border bg-background"
              >
                <div>
                  <h3 className="font-medium text-foreground">{task.title}</h3>
                  <p className="text-sm text-muted-foreground">{task.dueDate}</p>
                </div>
                <span
                  className={`px-2 py-1 text-xs rounded-full ${
                    task.status === "pending"
                      ? "bg-yellow-100 text-yellow-800"
                      : task.status === "upcoming"
                      ? "bg-blue-100 text-blue-800"
                      : "bg-green-100 text-green-800"
                  }`}
                >
                  {task.status}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Today's Schedule Preview */}
      <Card>
        <CardHeader>
          <CardTitle>Today&apos;s Schedule</CardTitle>
          <CardDescription>Your classes for today</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              { time: "8:00 AM - 9:00 AM", subject: "Mathematics", class: "Primary 5" },
              { time: "9:30 AM - 10:30 AM", subject: "English Language", class: "Primary 4" },
              { time: "11:00 AM - 12:00 PM", subject: "Mathematics", class: "Primary 6" },
              { time: "2:00 PM - 3:00 PM", subject: "Basic Science", class: "Primary 3" },
            ].map((schedule, index) => (
              <div
                key={index}
                className="flex items-center gap-4 p-3 rounded-lg bg-muted/50"
              >
                <div className="text-sm font-medium text-primary w-40">{schedule.time}</div>
                <div className="flex-1">
                  <span className="font-medium text-foreground">{schedule.subject}</span>
                  <span className="text-muted-foreground"> - {schedule.class}</span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
