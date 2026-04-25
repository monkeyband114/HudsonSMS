"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import Image from "next/image"
import { cn } from "@/lib/utils"
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  Calendar,
  Settings,
  Bell,
  ChevronLeft,
  Menu,
  DollarSign,
  Mail,
  Library,
  Link2,
  ClipboardCheck,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useState } from "react"

const sidebarLinks = [
  {
    title: "Dashboard",
    href: "/admin/dashboard",
    icon: LayoutDashboard,
  },
  {
    title: "Students",
    href: "/admin/students",
    icon: Users,
  },
  {
    title: "Teachers",
    href: "/admin/teachers",
    icon: GraduationCap,
  },
  {
    title: "Classes",
    href: "/admin/classes",
    icon: BookOpen,
  },
  {
    title: "Subjects",
    href: "/admin/subjects",
    icon: Library,
  },
  {
    title: "Assignments",
    href: "/admin/assignments",
    icon: Link2,
  },
  {
    title: "Results",
    href: "/admin/results",
    icon: ClipboardCheck,
  },
  {
    title: "Sessions",
    href: "/admin/sessions",
    icon: Calendar,
  },
  {
    title: "Fees",
    href: "/admin/fees",
    icon: DollarSign,
  },
  {
    title: "Announcements",
    href: "/admin/announcements",
    icon: Bell,
  },
  {
    title: "Messages",
    href: "/admin/messages",
    icon: Mail,
  },
  {
    title: "Settings",
    href: "/admin/settings",
    icon: Settings,
  },
]

export function AdminSidebar() {
  const pathname = usePathname()
  const [isMobileOpen, setIsMobileOpen] = useState(false)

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
            <p className="text-xs text-primary-foreground/70 truncate">Admin Portal</p>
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
        <nav className="p-4 space-y-1">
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
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-primary-foreground/10">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm text-primary-foreground/70 hover:text-primary-foreground transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to Website
          </Link>
        </div>
      </aside>
    </>
  )
}
