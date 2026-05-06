import React from "react"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { AdminSidebar } from "@/components/admin/admin-sidebar"
import { AdminHeader } from "@/components/admin/admin-header"

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login?role=admin")
  }

  // Check if user has admin role
  const userRole = user.user_metadata?.role
  if (userRole !== "admin") {
    redirect("/login?role=admin")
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
      full_name: metadata.full_name || user.email?.split("@")[0] || "Admin User",
      email: user.email || "",
      role: "admin",
      phone: metadata.phone || null,
      staff_id: null,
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
      <AdminSidebar />
      <div className="lg:pl-64">
        <AdminHeader 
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
