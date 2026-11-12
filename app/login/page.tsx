"use client"

import React from "react"
import { useState, useEffect, Suspense } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { AuthCard } from "@/components/auth-card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Shield, GraduationCap, BookOpen, Loader2, Eye, EyeOff } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import Loading from "./loading"

type LoginRole = "admin" | "teacher" | "student"

const LOGIN_ROLES: readonly string[] = ["admin", "teacher", "student"]

function isLoginRole(value: string | null): value is LoginRole {
  return value !== null && LOGIN_ROLES.includes(value)
}

function LoginForm() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const [role, setRole] = useState<LoginRole>("student")
  const [email, setEmail] = useState("")
  const [studentId, setStudentId] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const roleParam = searchParams.get("role")
    if (isLoginRole(roleParam)) {
      setRole(roleParam)
    }
  }, [searchParams])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    const supabase = createClient()

    try {
      // If student, validate student ID and password directly
      if (role === "student") {
        const trimmedStudentId = studentId.trim().toUpperCase()
        const trimmedPassword = password.trim()

        if (!trimmedStudentId || !trimmedPassword) {
          setError("Please enter your Student ID and password.")
          setIsLoading(false)
          return
        }

        const response = await fetch("/api/auth/student-lookup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentId: trimmedStudentId, password: trimmedPassword })
        })

        const result = await response.json()

        if (!response.ok) {
          if (result.redirectTo) {
            router.push(result.redirectTo)
            setIsLoading(false)
            return
          }
          setError(result.error || "Invalid Student ID or password.")
          setIsLoading(false)
          return
        }

        // Student credentials verified — now sign into Supabase to create a real session
        if (result.student && result.auth_email) {
          const { error: signInError } = await supabase.auth.signInWithPassword({
            email: result.auth_email,
            password: trimmedPassword,
          })

          if (signInError) {
            setError("Login failed. Please try again.")
            setIsLoading(false)
            return
          }

          router.push("/student/dashboard")
          return
        }
      }

      // For admin and teacher, use Supabase auth with email
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (signInError) {
        setError(signInError.message)
        setIsLoading(false)
        return
      }

      if (data.user) {
        // Check user role from metadata
        const userRole = data.user.user_metadata?.role || "student"

        // Validate role matches
        if (role === "admin" && userRole !== "admin") {
          setError("You do not have admin privileges.")
          await supabase.auth.signOut()
          setIsLoading(false)
          return
        }
        if (role === "teacher" && userRole !== "teacher") {
          setError("You do not have teacher privileges. Please select the correct role.")
          await supabase.auth.signOut()
          setIsLoading(false)
          return
        }
        if (role === "student" && userRole !== "student") {
          setError("Please select the correct role for your account.")
          await supabase.auth.signOut()
          setIsLoading(false)
          return
        }

        // Redirect based on role
        if (role === "admin") {
          router.push("/admin/dashboard")
        } else if (role === "teacher") {
          router.push("/teacher/dashboard")
        } else {
          router.push("/student/dashboard")
        }
      }
    } catch (error: any) {
      setError(error.message || "An unexpected error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthCard
      title="Login to Your Account"
      footer={
        <div className="space-y-2">
          <p>
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="text-accent hover:underline font-medium">
              Sign Up
            </Link>
          </p>
          <p>
            <Link href="/" className="text-muted-foreground hover:text-foreground transition-colors">
              Back to Home
            </Link>
          </p>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Error Message */}
        {error && (
          <div className="p-3 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md">
            {error}
          </div>
        )}

        {/* Role Selection */}
        <div className="space-y-3">
          <Label className="text-foreground font-medium">Select Your Role</Label>
          <RadioGroup
            value={role}
            onValueChange={(value) => {
              if (isLoginRole(value)) setRole(value)
            }}
            className="grid grid-cols-3 gap-3"
          >
            <div>
              <RadioGroupItem value="admin" id="admin" className="peer sr-only" />
              <Label
                htmlFor="admin"
                className="flex flex-col items-center justify-center rounded-lg border-2 border-input bg-background p-4 hover:bg-muted cursor-pointer peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5 transition-all"
              >
                <Shield className="h-6 w-6 mb-2 text-primary" />
                <span className="text-sm font-medium">Admin</span>
              </Label>
            </div>
            <div>
              <RadioGroupItem value="teacher" id="teacher" className="peer sr-only" />
              <Label
                htmlFor="teacher"
                className="flex flex-col items-center justify-center rounded-lg border-2 border-input bg-background p-4 hover:bg-muted cursor-pointer peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5 transition-all"
              >
                <GraduationCap className="h-6 w-6 mb-2 text-primary" />
                <span className="text-sm font-medium">Teacher</span>
              </Label>
            </div>
            <div>
              <RadioGroupItem value="student" id="student" className="peer sr-only" />
              <Label
                htmlFor="student"
                className="flex flex-col items-center justify-center rounded-lg border-2 border-input bg-background p-4 hover:bg-muted cursor-pointer peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5 transition-all"
              >
                <BookOpen className="h-6 w-6 mb-2 text-primary" />
                <span className="text-sm font-medium">Student</span>
              </Label>
            </div>
          </RadioGroup>
        </div>

        {/* Email/Student ID Field - Changes based on role */}
        <div className="space-y-2">
          {role === "student" ? (
            <>
              <Label htmlFor="studentId" className="text-foreground font-medium">Student ID</Label>
              <Input
                id="studentId"
                type="text"
                placeholder="e.g., HGS-0101"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value.toUpperCase())}
                required
                disabled={isLoading}
                className="bg-background border-input focus:border-accent focus:ring-accent"
              />
            </>
          ) : (
            <>
              <Label htmlFor="email" className="text-foreground font-medium">Email Address</Label>
              <Input
                id="email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isLoading}
                className="bg-background border-input focus:border-accent focus:ring-accent"
              />
            </>
          )}
        </div>

        {/* Password Field */}
        <div className="space-y-2">
          <Label htmlFor="password" className="text-foreground font-medium">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={isLoading}
              className="bg-background border-input focus:border-accent focus:ring-accent pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              tabIndex={-1}
            >
              {showPassword ? (
                <Eye className="h-4 w-4" />
              ) : (
                <EyeOff className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Forgot Password Link - Only for Students */}
        {role === "student" && (
          <div className="text-right">
            <Link
              href="/forgot-password"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Forgot Password?
            </Link>
          </div>
        )}

        {/* Submit Button */}
        <Button 
          type="submit" 
          className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Logging in...
            </>
          ) : (
            "Login"
          )}
        </Button>
      </form>
    </AuthCard>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<Loading />}>
      <LoginForm />
    </Suspense>
  )
}
