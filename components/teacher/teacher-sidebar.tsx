"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import Image from "next/image"
import { cn } from "@/lib/utils"
import {
  LayoutDashboard,
  BookOpen,
  Users,
  ClipboardList,
  FileText,
  FileCheck,
  ListTodo,
  ChevronLeft,
  Menu,
  LogOut,
  UserCircle,
  Bell,
  MessageSquare,
  ScrollText,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"

const sidebarLinks = [
  {
    title: "Dashboard",
    href: "/teacher/dashboard",
    icon: LayoutDashboard,
  },
  {
    title: "My Profile",
    href: "/teacher/profile",
    icon: UserCircle,
  },
  {
    title: "My Classes",
    href: "/teacher/classes",
    icon: Users,
  },
  {
    title: "My Subjects",
    href: "/teacher/subjects",
    icon: BookOpen,
  },
  {
    title: "Attendance",
    href: "/teacher/attendance",
    icon: ClipboardList,
  },
  {
    title: "Results",
    href: "/teacher/results",
    icon: FileText,
  },
  {
    title: "Report Cards",
    href: "/teacher/report-cards",
    icon: ScrollText,
  },
  {
    title: "Assignments",
    href: "/teacher/assignments",
    icon: FileCheck,
  },
  {
    title: "Notices",
    href: "/teacher/notices",
    icon: Bell,
  },
  {
    title: "Messages",
    href: "/teacher/messages",
    icon: MessageSquare,
  },
  {
    title: "Tasks & Quizzes",
    href: "/teacher/tasks",
    icon: ListTodo,
  },
]

export function TeacherSidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const [isMobileOpen, setIsMobileOpen] = useState(false)

  const handleSignOut = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push("/login?role=teacher")
    router.refresh()
  }

  return (
    <>
      {/* Mobile Menu Button */}
      <Button
        variant="ghost"
        size="icon"
        className="fixed top-4 left-4 z-50 lg:hidden"
        onClick={() => setIsMobileOpen(!isMobileOpen)}
      >
        <Menu className="h-6 w-6" />
      </Button>

      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed top-0 left-0 z-40 h-screen w-64 bg-primary text-primary-foreground transition-transform duration-300 lg:translate-x-0",
          isMobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Logo Section */}
        <div className="flex items-center gap-3 p-6 border-b border-primary-foreground/10">
          <Image
            src="/images/hudson-logo.png"
            alt="Hudson Group of Schools Logo"
            width={40}
            height={40}
            className="rounded-lg shadow-md"
          />
          <div className="flex-1 min-w-0">
            <h2 className="font-black text-sm leading-tight truncate">Hudson</h2>
            <p className="text-xs text-primary-foreground/70 truncate">Teacher Portal</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden text-primary-foreground hover:bg-primary-foreground/10"
            onClick={() => setIsMobileOpen(false)}
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
        </div>

        {/* Navigation */}
        <nav className="p-4 space-y-1 flex-1 overflow-y-auto">
          {sidebarLinks.map((link) => {
            const isActive = pathname === link.href
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "text-primary-foreground/70 hover:bg-primary-foreground/10 hover:text-primary-foreground"
                )}
              >
                <link.icon className="h-5 w-5" />
                {link.title}
              </Link>
            )
          })}
        </nav>

        {/* Footer */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-primary-foreground/10 space-y-2">
          <button
            onClick={handleSignOut}
            className="flex items-center gap-2 w-full text-sm text-primary-foreground/70 hover:text-primary-foreground transition-colors px-4 py-2 rounded-lg hover:bg-primary-foreground/10"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
          <Link
            href="/"
            className="flex items-center gap-2 text-sm text-primary-foreground/70 hover:text-primary-foreground transition-colors px-4 py-2"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to Website
          </Link>
        </div>
      </aside>
    </>
  )
}
