import React from "react"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { TeacherSidebar } from "@/components/teacher/teacher-sidebar"
import { TeacherHeader } from "@/components/teacher/teacher-header"

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login?role=teacher")
  }

  // Check if user has teacher role
  const userRole = user.user_metadata?.role
  if (userRole !== "teacher") {
    // If admin trying to access teacher routes, redirect to admin
    if (userRole === "admin") {
      redirect("/admin/dashboard")
    }
    // Otherwise redirect to login
    redirect("/login?role=teacher")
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
      full_name: metadata.full_name || user.email?.split("@")[0] || "Teacher",
      email: user.email || "",
      role: "teacher",
      phone: metadata.phone || null,
      staff_id: metadata.staff_id || null,
      admission_number: null,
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
      <TeacherSidebar />
      <div className="lg:pl-64">
        <TeacherHeader 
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
