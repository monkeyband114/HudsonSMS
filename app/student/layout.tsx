import React from "react"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { StudentSidebar } from "@/components/student/student-sidebar"
import { StudentHeader } from "@/components/student/student-header"

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/student-login")
  }

  // Check if user has student role
  const userRole = user.user_metadata?.role
  if (userRole !== "student") {
    // If admin trying to access student routes, redirect to admin
    if (userRole === "admin") {
      redirect("/admin/dashboard")
    }
    // If teacher trying to access student routes, redirect to teacher
    if (userRole === "teacher") {
      redirect("/teacher/dashboard")
    }
    // Otherwise redirect to student login
    redirect("/student-login")
  }

  // Get user profile and check account status
  let { data: userProfile } = await supabase
    .from("users")
    .select("*")
    .eq("id", user.id)
    .single()

  // If no profile exists, create one from auth metadata
  if (!userProfile) {
    const metadata = user.user_metadata || {}
    const newProfile = {
      id: user.id,
      full_name: metadata.full_name || user.email?.split("@")[0] || "Student",
      email: user.email || "",
      role: "student",
      phone: metadata.phone || null,
      staff_id: null,
      admission_number: metadata.admission_number || null,
      profile_photo_url: null,
      account_status: "active",
    }
    
    const { data: createdProfile } = await supabase
      .from("users")
      .insert(newProfile)
      .select()
      .single()
    
    userProfile = createdProfile || newProfile as typeof userProfile
  }

  // Check if account is approved and active
  if (userProfile?.account_status !== "active") {
    redirect("/account-status")
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <StudentSidebar />
      <div className="lg:pl-64">
        <StudentHeader 
          user={user} 
          userProfile={userProfile} 
        />
        <main className="p-6">
          {children}
        </main>
      </div>
    </div>
  )
}
