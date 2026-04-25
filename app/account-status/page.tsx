"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Clock, XCircle, LogOut, RefreshCw, Loader2 } from "lucide-react"

type AccountStatus = "pending" | "suspended" | "active" | null

export default function AccountStatusPage() {
  const [status, setStatus] = useState<AccountStatus>(null)
  const [userName, setUserName] = useState("")
  const [userEmail, setUserEmail] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    checkAccountStatus()
  }, [])

  async function checkAccountStatus() {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      
      if (!user) {
        router.push("/login")
        return
      }

      setUserName(user.user_metadata?.full_name || "User")
      setUserEmail(user.email || "")

      // Fetch account status from users table
      const { data: userData, error } = await supabase
        .from("users")
        .select("account_status")
        .eq("id", user.id)
        .single()

      if (error) {
        console.error("Error fetching account status:", error)
        // If user not found in users table, treat as pending
        setStatus("pending")
      } else if (userData) {
        const accountStatus = userData.account_status as AccountStatus
        
        // If account is active, redirect to appropriate dashboard
        if (accountStatus === "active") {
          const role = user.user_metadata?.role || "student"
          if (role === "admin") {
            router.push("/admin/dashboard")
          } else if (role === "teacher") {
            router.push("/teacher/dashboard")
          } else {
            router.push("/student/dashboard")
          }
          return
        }
        
        setStatus(accountStatus)
      }
    } catch (error) {
      console.error("Error checking account status:", error)
    } finally {
      setIsLoading(false)
    }
  }

  async function handleRefresh() {
    setIsRefreshing(true)
    await checkAccountStatus()
    setIsRefreshing(false)
  }

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push("/login")
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted/30 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          {status === "pending" ? (
            <>
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100">
                <Clock className="h-8 w-8 text-amber-600" />
              </div>
              <CardTitle className="text-2xl text-foreground">Account Pending Approval</CardTitle>
              <CardDescription className="text-muted-foreground">
                Your account is awaiting administrator approval
              </CardDescription>
            </>
          ) : status === "suspended" ? (
            <>
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
                <XCircle className="h-8 w-8 text-red-600" />
              </div>
              <CardTitle className="text-2xl text-foreground">Account Suspended</CardTitle>
              <CardDescription className="text-muted-foreground">
                Your account has been suspended
              </CardDescription>
            </>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="rounded-lg bg-muted/50 p-4 space-y-2">
            <p className="text-sm text-muted-foreground">Logged in as:</p>
            <p className="font-medium text-foreground">{userName}</p>
            <p className="text-sm text-muted-foreground">{userEmail}</p>
          </div>

          {status === "pending" && (
            <div className="space-y-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm text-amber-800">
                  Your registration is complete and your account is currently being reviewed. 
                  An administrator will approve your account shortly. You will be able to access 
                  your dashboard once approved.
                </p>
              </div>
              <Button 
                variant="outline" 
                className="w-full" 
                onClick={handleRefresh}
                disabled={isRefreshing}
              >
                {isRefreshing ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="mr-2 h-4 w-4" />
                )}
                Check Status Again
              </Button>
            </div>
          )}

          {status === "suspended" && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4">
              <p className="text-sm text-red-800">
                Your account has been suspended by an administrator. If you believe this is 
                an error, please contact the school administration for assistance.
              </p>
            </div>
          )}

          <div className="flex flex-col gap-3">
            <Button 
              variant="outline" 
              className="w-full" 
              onClick={handleLogout}
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sign Out
            </Button>
            <Link href="/" className="w-full">
              <Button variant="ghost" className="w-full text-muted-foreground">
                Return to Home
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
