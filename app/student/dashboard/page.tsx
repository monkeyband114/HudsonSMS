"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { createClient } from "@/lib/supabase/client"
import { 
  BookOpen, 
  ClipboardList, 
  FileCheck, 
  Bell,
  Calendar,
  GraduationCap,
  Users,
  FileText,
  Megaphone,
  X,
  Banknote,
  CheckCircle2,
  AlertCircle,
} from "lucide-react"
import { fetchClassFee } from "@/lib/supabase/studentResults"

interface UserProfile {
  id: string
  full_name: string
  email: string
  role: string
  student_id: string | null
  admission_number: string | null
  profile_photo_url: string | null
  fee_status: string | null
}

interface FeeInfo {
  amount: number | null
  fee_type: string | null
  class_name: string | null
}

interface DashboardStats {
  attendancePercentage: number
  totalAttendanceDays: number
  presentDays: number
  totalAssignments: number
  pendingAssignments: number
  submittedAssignments: number
}

interface EnrollmentInfo {
  class_name: string
  session_name: string
  term: string
}

interface Notice {
  id: string
  title: string
  content: string
  published_at: string
}

interface Announcement {
  id: string
  title: string
  content: string
  created_at: string
}

export default function StudentDashboardPage() {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
  const [enrollment, setEnrollment] = useState<EnrollmentInfo | null>(null)
  const [stats, setStats] = useState<DashboardStats>({
    attendancePercentage: 0,
    totalAttendanceDays: 0,
    presentDays: 0,
    totalAssignments: 0,
    pendingAssignments: 0,
    submittedAssignments: 0,
  })
  const [notices, setNotices] = useState<Notice[]>([])
  const [subjectCount, setSubjectCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [showBanner, setShowBanner] = useState(true)
  const [feeInfo, setFeeInfo] = useState<FeeInfo | null>(null)
  const [feeStatus, setFeeStatus] = useState<string | null>(null)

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
          setFeeStatus(profile.fee_status ?? null)
        }

        // Get student enrollment info from new table
        const { data: enrollmentData } = await supabase
          .from("student_enrollments_v2")
          .select(`
            class_id,
            session_id,
            classes:class_id (class_name),
            academic_sessions:session_id (session_name, term)
          `)
          .eq("student_id", user.id)
          .single()

        let classId = null
        let sessionId = null

        if (enrollmentData) {
          const classData = enrollmentData.classes as unknown as { class_name: string }
          const sessionData = enrollmentData.academic_sessions as unknown as { session_name: string, term: string }
          classId = enrollmentData.class_id
          sessionId = enrollmentData.session_id
          
          setEnrollment({
            class_name: classData?.class_name || "Not Assigned",
            session_name: sessionData?.session_name || "Not Assigned",
            term: sessionData?.term || "",
          })

          // Fetch fee amount for this class
          const fee = await fetchClassFee(user.id)
          setFeeInfo(fee)
        }

        // Get attendance stats
        const { data: attendanceData, count: totalDays } = await supabase
          .from("attendance")
          .select("*", { count: "exact" })
          .eq("student_id", user.id)

        const presentDays = attendanceData?.filter((a: { status: string | null }) => a.status === "present").length || 0
        const attendancePercentage = totalDays ? Math.round((presentDays / totalDays) * 100) : 0

        // Get assignments count
        let totalAssignments = 0
        let pendingAssignments = 0
        let submittedAssignments = 0

        if (classId) {
          const { data: assignments } = await supabase
            .from("assignments")
            .select("id")
            .eq("class_id", classId)
            .eq("status", "active")

          totalAssignments = assignments?.length || 0

          if (assignments && assignments.length > 0) {
            const assignmentIds = assignments.map((a: { id: string }) => a.id)
            
            // Get submissions for these assignments
            const { data: submissions } = await supabase
              .from("assignment_submissions")
              .select("assignment_id")
              .eq("student_id", user.id)
              .in("assignment_id", assignmentIds)

            submittedAssignments = submissions?.length || 0
            pendingAssignments = totalAssignments - submittedAssignments
          }
        }

        // Get subject count from class_subjects via the service-role API
        // (student_subject_enrollments may be empty if not manually enrolled)
        try {
          const classInfoRes = await fetch("/api/student/class-info")
          const classInfoData = await classInfoRes.json()
          setSubjectCount(classInfoData.subjectCount ?? 0)
        } catch {
          setSubjectCount(0)
        }

        setStats({
          attendancePercentage,
          totalAttendanceDays: totalDays || 0,
          presentDays,
          totalAssignments,
          pendingAssignments,
          submittedAssignments,
        })

        // Get recent notices
        const { data: noticesData } = await supabase
          .from("notices")
          .select("id, title, content, published_at")
          .eq("is_published", true)
          .or("target_audience.eq.all,target_audience.eq.student")
          .order("published_at", { ascending: false })
          .limit(5)

        if (noticesData) {
          setNotices(noticesData)
        }

        // Get announcements for banner
        const { data: announcementsData } = await supabase
          .from("announcements")
          .select("id, title, content, created_at")
          .eq("is_active", true)
          .or("target_audience.eq.all,target_audience.eq.students")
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
      title: "My Class",
      description: "View class and teachers",
      icon: Users,
      href: "/student/my-class",
      color: "bg-blue-500/10 text-blue-600",
    },
    {
      title: "View Results",
      description: "Check your performance",
      icon: FileText,
      href: "/student/results",
      color: "bg-green-500/10 text-green-600",
    },
    {
      title: "My Attendance",
      description: "View attendance records",
      icon: ClipboardList,
      href: "/student/attendance",
      color: "bg-orange-500/10 text-orange-600",
    },
    {
      title: "Assignments",
      description: "View and submit work",
      icon: FileCheck,
      href: "/student/assignments",
      color: "bg-purple-500/10 text-purple-600",
    },
  ]

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 bg-muted animate-pulse rounded" />
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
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
          {getGreeting()}, {userProfile?.full_name?.split(" ")[0] || "Student"}!
        </h1>
        <p className="text-muted-foreground mt-1">
          Welcome to your learning portal. Stay focused and keep learning!
        </p>
        <div className="flex flex-wrap gap-4 mt-3">
          {(userProfile?.student_id || userProfile?.admission_number) && (
            <p className="text-sm text-muted-foreground">
              Student ID: <span className="font-medium text-foreground">{userProfile.student_id || userProfile.admission_number}</span>
            </p>
          )}
          {enrollment && (
            <>
              <p className="text-sm text-muted-foreground">
                Class: <span className="font-medium text-foreground">{enrollment.class_name}</span>
              </p>
              <p className="text-sm text-muted-foreground">
                Session: <span className="font-medium text-foreground">{enrollment.session_name}</span>
                {enrollment.term && (
                  <Badge className="ml-2 bg-primary/10 text-primary text-xs">{enrollment.term} Term</Badge>
                )}
              </p>
            </>
          )}
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Attendance
            </CardTitle>
            <ClipboardList className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{stats.attendancePercentage}%</div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.presentDays} of {stats.totalAttendanceDays} days
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Assignments
            </CardTitle>
            <FileCheck className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{stats.totalAssignments}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.pendingAssignments} pending, {stats.submittedAssignments} submitted
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Enrolled Subjects
            </CardTitle>
            <BookOpen className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground">{subjectCount}</div>
            <p className="text-xs text-muted-foreground mt-1">This session</p>
          </CardContent>
        </Card>

        {/* Fee Card — only shown when student is in a class */}
        {feeInfo ? (
          <Card className={feeStatus === "paid" ? "border-green-200 bg-green-50/40" : "border-red-200 bg-red-50/40"}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                School Fees
              </CardTitle>
              <Banknote className={`h-4 w-4 ${feeStatus === "paid" ? "text-green-600" : "text-red-500"}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">
                {feeInfo.amount !== null
                  ? `₦${Number(feeInfo.amount).toLocaleString("en-NG")}`
                  : "—"}
              </div>
              <div className="flex items-center gap-1.5 mt-1">
                {feeStatus === "paid" ? (
                  <>
                    <CheckCircle2 className="h-3 w-3 text-green-600" />
                    <span className="text-xs font-medium text-green-700">Fees Paid</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-3 w-3 text-red-500" />
                    <span className="text-xs font-medium text-red-600">Fees Unpaid</span>
                  </>
                )}
              </div>
              {feeInfo.fee_type && (
                <p className="text-xs text-muted-foreground mt-1 capitalize">{feeInfo.fee_type}</p>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Class
              </CardTitle>
              <GraduationCap className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{enrollment?.class_name || "N/A"}</div>
              <p className="text-xs text-muted-foreground mt-1">Current enrollment</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Access important features quickly</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            {quickActions.map((action) => (
              <Link
                key={action.title}
                href={action.href}
                className="flex flex-col items-center gap-3 p-4 rounded-lg border bg-background hover:bg-muted/50 transition-colors"
              >
                <div className={`p-3 rounded-full ${action.color}`}>
                  <action.icon className="h-6 w-6" />
                </div>
                <div className="text-center">
                  <h3 className="font-medium text-foreground text-sm">{action.title}</h3>
                  <p className="text-xs text-muted-foreground mt-1">{action.description}</p>
                </div>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Recent Notices */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Notices</CardTitle>
            <CardDescription>Important announcements from school</CardDescription>
          </div>
          <Link 
            href="/student/notices" 
            className="text-sm text-primary hover:underline"
          >
            View all
          </Link>
        </CardHeader>
        <CardContent className="space-y-4">
          {notices.length > 0 ? (
            notices.map((notice) => (
              <div
                key={notice.id}
                className="flex items-start gap-4 p-3 rounded-lg bg-muted/50"
              >
                <div className="p-2 rounded-lg bg-primary/10">
                  <Bell className="h-4 w-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium text-foreground text-sm truncate">{notice.title}</h3>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{notice.content}</p>
                  {notice.published_at && (
                    <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {new Date(notice.published_at).toLocaleDateString()}
                    </p>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Bell className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No notices at the moment</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
