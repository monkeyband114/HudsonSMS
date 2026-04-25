"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  GraduationCap,
  Calendar,
  Users,
  BookOpen,
  User,
  Mail,
  Phone,
} from "lucide-react"

interface ClassInfo {
  id: string
  class_name: string
  description: string | null
}

interface SessionInfo {
  id: string
  session_name: string
  term: string
  start_date: string | null
  end_date: string | null
}

interface TeacherInfo {
  id: string
  full_name: string
  email: string
  phone: string | null
  profile_photo_url: string | null
  is_class_teacher: boolean
}

interface SubjectInfo {
  id: string
  subject_name: string
  teacher_name: string | null
  teacher_id: string | null
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

export default function MyClassPage() {
  const [classInfo, setClassInfo] = useState<ClassInfo | null>(null)
  const [sessionInfo, setSessionInfo] = useState<SessionInfo | null>(null)
  const [classTeachers, setClassTeachers] = useState<TeacherInfo[]>([])
  const [subjects, setSubjects] = useState<SubjectInfo[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchClassData() {
      try {
        const res = await fetch("/api/student/class-info")
        const data = await res.json()

        if (!data.enrollment) {
          setLoading(false)
          return
        }

        setClassInfo(data.enrollment.classes as ClassInfo)
        setSessionInfo(data.enrollment.academic_sessions as SessionInfo)
        setClassTeachers(data.classTeachers || [])
        setSubjects(data.subjects || [])
      } catch {
        // fail silently — empty state shown below
      } finally {
        setLoading(false)
      }
    }
    fetchClassData()
  }, [])

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-6 md:grid-cols-2">
          {[1, 2].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <Skeleton className="h-32 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardContent className="p-6">
            <Skeleton className="h-24 w-full" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="grid gap-4 md:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!classInfo) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">My Class</h1>
          <p className="text-muted-foreground">View your class information</p>
        </div>
        <Card>
          <CardContent className="p-12 text-center">
            <GraduationCap className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <h3 className="font-medium text-foreground mb-2">Not Enrolled</h3>
            <p className="text-muted-foreground text-sm">
              You are not currently enrolled in any class. Please contact your administrator.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const primaryTeachers = classTeachers.filter((t) => t.is_class_teacher)
  const otherTeachers = classTeachers.filter((t) => !t.is_class_teacher)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">My Class</h1>
        <p className="text-muted-foreground">Your class, teachers, and subjects</p>
      </div>

      {/* Class & Session */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center gap-4">
            <div className="p-3 rounded-lg bg-primary/10">
              <GraduationCap className="h-6 w-6 text-primary" />
            </div>
            <div>
              <CardTitle>Current Class</CardTitle>
              <CardDescription>Your enrolled class</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-foreground mb-2">{classInfo.class_name}</div>
            {classInfo.description && (
              <p className="text-sm text-muted-foreground">{classInfo.description}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-4">
            <div className="p-3 rounded-lg bg-accent/10">
              <Calendar className="h-6 w-6 text-accent" />
            </div>
            <div>
              <CardTitle>Academic Session</CardTitle>
              <CardDescription>Current session and term</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {sessionInfo ? (
              <>
                <div className="text-2xl font-bold text-foreground mb-1">
                  {sessionInfo.session_name}
                </div>
                <Badge className="bg-primary/10 text-primary">{sessionInfo.term} Term</Badge>
                {sessionInfo.start_date && sessionInfo.end_date && (
                  <p className="text-sm text-muted-foreground mt-2">
                    {new Date(sessionInfo.start_date).toLocaleDateString()} –{" "}
                    {new Date(sessionInfo.end_date).toLocaleDateString()}
                  </p>
                )}
              </>
            ) : (
              <p className="text-muted-foreground">No active session</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Teachers */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            {classTeachers.length > 1 ? "Class Teachers" : "Class Teacher"}
          </CardTitle>
          <CardDescription>
            {classTeachers.length > 0
              ? `${classTeachers.length} teacher${classTeachers.length > 1 ? "s" : ""} assigned to your class`
              : "Teacher information for your class"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {classTeachers.length > 0 ? (
            <div className="space-y-4">
              {/* Class teachers shown first */}
              {[...primaryTeachers, ...otherTeachers].map((teacher) => (
                <div
                  key={teacher.id}
                  className="flex items-start gap-4 p-4 rounded-lg border bg-background"
                >
                  <Avatar className="h-14 w-14 border-2 border-primary/20 flex-shrink-0">
                    <AvatarImage
                      src={teacher.profile_photo_url || undefined}
                      alt={teacher.full_name}
                    />
                    <AvatarFallback className="bg-primary text-primary-foreground text-base">
                      {getInitials(teacher.full_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <h3 className="font-semibold text-foreground">{teacher.full_name}</h3>
                      {teacher.is_class_teacher && (
                        <Badge className="bg-green-100 text-green-800 text-xs">Class Teacher</Badge>
                      )}
                    </div>
                    <div className="grid gap-1 sm:grid-cols-2">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Mail className="h-3.5 w-3.5 flex-shrink-0" />
                        <span className="truncate">{teacher.email}</span>
                      </div>
                      {teacher.phone && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Phone className="h-3.5 w-3.5 flex-shrink-0" />
                          <span>{teacher.phone}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <User className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No teacher assigned to this class yet</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Subjects */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-primary" />
                Subjects
              </CardTitle>
              <CardDescription>
                {subjects.length > 0
                  ? `${subjects.length} subject${subjects.length > 1 ? "s" : ""} offered in ${classInfo.class_name}`
                  : "Subjects offered in your class"}
              </CardDescription>
            </div>
            {subjects.length > 0 && (
              <Badge className="bg-primary/10 text-primary text-sm px-3 py-1">
                {subjects.length} Subject{subjects.length > 1 ? "s" : ""}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {subjects.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {subjects.map((subject, index) => (
                <div
                  key={subject.id ?? index}
                  className="p-4 rounded-lg border bg-background hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 rounded-lg bg-primary/10 flex-shrink-0">
                      <BookOpen className="h-4 w-4 text-primary" />
                    </div>
                    <h3 className="font-medium text-foreground text-sm leading-tight">
                      {subject.subject_name}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <User className="h-3 w-3 flex-shrink-0" />
                    <span>{subject.teacher_name ?? "No teacher assigned"}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <BookOpen className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No subjects have been added to this class yet</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
