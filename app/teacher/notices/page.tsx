"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { createClient } from "@/lib/supabase/client"
import { Bell, Calendar, FileText, AlertTriangle, Info, Megaphone } from "lucide-react"

interface Notice {
  id: string
  title: string
  content: string
  published_at: string | null
  target_audience: string
  is_published: boolean
}

export default function TeacherNoticesPage() {
  const [notices, setNotices] = useState<Notice[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchNotices() {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("notices")
        .select("id, title, content, published_at, target_audience, is_published")
        .eq("is_published", true)
        .order("published_at", { ascending: false })

      if (!error && data) {
        setNotices(data)
      }
      setLoading(false)
    }
    fetchNotices()
  }, [])

  const getAudienceIcon = (audience: string) => {
    switch (audience) {
      case "teachers":
        return <FileText className="h-5 w-5 text-blue-600" />
      case "students":
        return <Info className="h-5 w-5 text-green-600" />
      case "all":
        return <Megaphone className="h-5 w-5 text-primary" />
      default:
        return <Info className="h-5 w-5 text-muted-foreground" />
    }
  }

  const getAudienceBadge = (audience: string) => {
    switch (audience) {
      case "teachers":
        return <Badge className="bg-blue-100 text-blue-800">Teachers</Badge>
      case "students":
        return <Badge className="bg-green-100 text-green-800">Students</Badge>
      case "all":
        return <Badge className="bg-primary/10 text-primary">All Staff</Badge>
      default:
        return <Badge variant="secondary">{audience}</Badge>
    }
  }

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "Date unknown"
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    })
  }

  // Notices published within the last 7 days are "new"
  const isNew = (dateStr: string | null) => {
    if (!dateStr) return false
    const diff = Date.now() - new Date(dateStr).getTime()
    return diff < 7 * 24 * 60 * 60 * 1000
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

  const newCount = notices.filter((n) => isNew(n.published_at)).length

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Notices</h1>
          <p className="text-muted-foreground">Stay updated with school announcements</p>
        </div>
        {newCount > 0 && (
          <Badge className="bg-primary text-primary-foreground">
            {newCount} New
          </Badge>
        )}
      </div>

      {/* Summary Banner */}
      <Card className="border-0 bg-primary/5">
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-full bg-primary/10">
              <Bell className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h2 className="font-semibold text-foreground">Stay Informed</h2>
              <p className="text-sm text-muted-foreground">
                Check this page regularly for important school announcements and updates from the administration.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Notices List */}
      {notices.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Bell className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <p className="font-medium text-foreground">No notices yet</p>
            <p className="text-sm text-muted-foreground mt-1">Check back later for announcements from the administration.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {notices.map((notice) => (
            <Card key={notice.id} className={isNew(notice.published_at) ? "ring-2 ring-primary/20" : ""}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="p-2 rounded-lg bg-muted shrink-0">
                      {getAudienceIcon(notice.target_audience)}
                    </div>
                    <div className="min-w-0">
                      <CardTitle className="text-base flex flex-wrap items-center gap-2">
                        <span className="truncate">{notice.title}</span>
                        {isNew(notice.published_at) && (
                          <Badge className="bg-primary text-primary-foreground text-xs shrink-0">New</Badge>
                        )}
                      </CardTitle>
                      <CardDescription className="flex items-center gap-1.5 mt-1">
                        <Calendar className="h-3 w-3" />
                        {formatDate(notice.published_at)}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="shrink-0">{getAudienceBadge(notice.target_audience)}</div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground leading-relaxed">{notice.content}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Legend */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Audience Types</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4 text-sm">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-primary" />
              <span className="text-muted-foreground">All Staff — Everyone</span>
            </div>
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-blue-600" />
              <span className="text-muted-foreground">Teachers — Teacher-specific</span>
            </div>
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-green-600" />
              <span className="text-muted-foreground">Students — Student-facing</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
