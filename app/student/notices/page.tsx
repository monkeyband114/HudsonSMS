"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Bell, Calendar, FileText, AlertTriangle, Info, Megaphone } from "lucide-react"

interface Notice {
  id: string
  title: string
  content: string
  date: string
  type: "general" | "exam" | "event" | "urgent" | "holiday"
  isNew: boolean
}

export default function StudentNoticesPage() {
  const [loading, setLoading] = useState(true)

  // Sample notices data
  const notices: Notice[] = [
    {
      id: "1",
      title: "Mid-Term Examination Schedule",
      content: "The mid-term examinations for all classes will commence on February 10, 2026 and end on February 21, 2026. Please ensure you prepare adequately. Examination timetables will be available from your class teachers.",
      date: "Jan 25, 2026",
      type: "exam",
      isNew: true,
    },
    {
      id: "2",
      title: "Annual Sports Day Event",
      content: "We are excited to announce our Annual Sports Day scheduled for February 28, 2026. All students are expected to participate in at least one sporting event. Registration for events starts next week.",
      date: "Jan 24, 2026",
      type: "event",
      isNew: true,
    },
    {
      id: "3",
      title: "School Bus Route Changes",
      content: "Due to ongoing road construction, some school bus routes will be modified starting January 27, 2026. Please check with the transport office for updated schedules and pickup points.",
      date: "Jan 23, 2026",
      type: "urgent",
      isNew: true,
    },
    {
      id: "4",
      title: "Parent-Teacher Meeting",
      content: "The first term parent-teacher meeting is scheduled for February 1, 2026 from 2:00 PM to 5:00 PM. Parents are encouraged to attend to discuss their children's academic progress.",
      date: "Jan 20, 2026",
      type: "general",
      isNew: false,
    },
    {
      id: "5",
      title: "Library New Books",
      content: "The school library has received a new collection of books covering various subjects including science fiction, history, and mathematics. Students are encouraged to visit the library and explore the new additions.",
      date: "Jan 18, 2026",
      type: "general",
      isNew: false,
    },
    {
      id: "6",
      title: "Republic Day Holiday",
      content: "Please note that the school will be closed on January 26, 2026 in observance of Republic Day. Classes will resume on January 27, 2026.",
      date: "Jan 15, 2026",
      type: "holiday",
      isNew: false,
    },
    {
      id: "7",
      title: "Science Exhibition",
      content: "The annual science exhibition will be held on March 15, 2026. Students interested in participating should register with their science teachers by February 15, 2026.",
      date: "Jan 12, 2026",
      type: "event",
      isNew: false,
    },
  ]

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 500)
    return () => clearTimeout(timer)
  }, [])

  const newNotices = notices.filter(n => n.isNew).length

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "exam":
        return <FileText className="h-5 w-5 text-blue-600" />
      case "event":
        return <Calendar className="h-5 w-5 text-green-600" />
      case "urgent":
        return <AlertTriangle className="h-5 w-5 text-red-600" />
      case "holiday":
        return <Megaphone className="h-5 w-5 text-purple-600" />
      default:
        return <Info className="h-5 w-5 text-gray-600" />
    }
  }

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "exam":
        return <Badge className="bg-blue-100 text-blue-800">Examination</Badge>
      case "event":
        return <Badge className="bg-green-100 text-green-800">Event</Badge>
      case "urgent":
        return <Badge className="bg-red-100 text-red-800">Urgent</Badge>
      case "holiday":
        return <Badge className="bg-purple-100 text-purple-800">Holiday</Badge>
      default:
        return <Badge className="bg-gray-100 text-gray-800">General</Badge>
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-muted animate-pulse rounded" />
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="h-24 bg-muted animate-pulse rounded" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Notices</h1>
          <p className="text-muted-foreground">Stay updated with school announcements</p>
        </div>
        {newNotices > 0 && (
          <Badge className="bg-primary text-primary-foreground">
            {newNotices} New
          </Badge>
        )}
      </div>

      {/* Summary Card */}
      <Card className="bg-gradient-to-r from-primary/10 to-accent/10 border-0">
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-full bg-primary/20">
              <Bell className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h2 className="font-semibold text-foreground">Stay Informed</h2>
              <p className="text-sm text-muted-foreground">
                Check this page regularly for important school announcements and updates
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Notices List */}
      <div className="space-y-4">
        {notices.map((notice) => (
          <Card key={notice.id} className={notice.isNew ? "ring-2 ring-primary/20" : ""}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-muted">
                    {getTypeIcon(notice.type)}
                  </div>
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2">
                      {notice.title}
                      {notice.isNew && (
                        <Badge className="bg-primary text-primary-foreground text-xs">New</Badge>
                      )}
                    </CardTitle>
                    <CardDescription className="flex items-center gap-2 mt-1">
                      <Calendar className="h-3 w-3" />
                      {notice.date}
                    </CardDescription>
                  </div>
                </div>
                {getTypeBadge(notice.type)}
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground leading-relaxed">{notice.content}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Legend */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Notice Categories</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 text-sm">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-gray-600" />
              <span className="text-muted-foreground">General - Regular announcements</span>
            </div>
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-blue-600" />
              <span className="text-muted-foreground">Examination - Exam related notices</span>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-green-600" />
              <span className="text-muted-foreground">Event - School events</span>
            </div>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <span className="text-muted-foreground">Urgent - Important updates</span>
            </div>
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-purple-600" />
              <span className="text-muted-foreground">Holiday - School holidays</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
