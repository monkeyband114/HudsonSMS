"use client"

import React from "react"
import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AuthCard } from "@/components/auth-card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Shield, GraduationCap, BookOpen, Loader2, Eye, EyeOff } from "lucide-react"
import { createClient } from "@/lib/supabase/client"

export default function SignUpPage() {
  const router = useRouter()
  const [role, setRole] = useState("student")
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [confirmEmail, setConfirmEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    // Prevent student signup
    if (role === "student") {
      setError("Student accounts must be created by an administrator. Please contact your school.")
      return
    }

    // Validate emails match
    if (email !== confirmEmail) {
      setError("Email addresses do not match. Please confirm your email.")
      return
    }

    // Validate passwords match
    if (password !== confirmPassword) {
      setError("Passwords do not match.")
      return
    }

    // Validate password strength
    if (password.length < 6) {
      setError("Password must be at least 6 characters long.")
      return
    }

    setIsLoading(true)

    const supabase = createClient()

    try {
      // Sign up without email verification
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role: role,
          },
        },
      })

      if (signUpError) {
        setError(signUpError.message)
        setIsLoading(false)
        return
      }

      if (data.user) {
        // Redirect to success page
        router.push("/signup/success")
      }
    } catch (err) {
      setError("An unexpected error occurred. Please try again.")
      console.error("Signup error:", err)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthCard
      title="Create an Account"
      footer={
        <div className="space-y-2">
          <p>
            Already have an account?{" "}
            <Link href="/login" className="text-accent hover:underline font-medium">
              Login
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
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Error Message */}
        {error && (
          <div className="p-3 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md">
            {error}
          </div>
        )}

        {/* Role Selection */}
        <div className="space-y-3">
          <Label className="text-foreground font-medium">Select Your Role</Label>
          <RadioGroup value={role} onValueChange={setRole} className="grid grid-cols-3 gap-3">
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
              <RadioGroupItem value="student" id="student" className="peer sr-only" disabled />
              <Label
                htmlFor="student"
                className="flex flex-col items-center justify-center rounded-lg border-2 border-input bg-muted/50 p-4 cursor-not-allowed opacity-60"
              >
                <BookOpen className="h-6 w-6 mb-2 text-muted-foreground" />
                <span className="text-sm font-medium text-muted-foreground">Student</span>
                <span className="text-xs text-muted-foreground mt-1">Admin Only</span>
              </Label>
            </div>
          </RadioGroup>
        </div>

        {/* Full Name Field */}
        <div className="space-y-2">
          <Label htmlFor="fullName" className="text-foreground font-medium">Full Name</Label>
          <Input
            id="fullName"
            type="text"
            placeholder="Enter your full name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            disabled={isLoading}
            className="bg-background border-input focus:border-accent focus:ring-accent"
          />
        </div>

        {/* Email Field */}
        <div className="space-y-2">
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
        </div>

        {/* Confirm Email Field */}
        <div className="space-y-2">
          <Label htmlFor="confirmEmail" className="text-foreground font-medium">Confirm Email Address</Label>
          <Input
            id="confirmEmail"
            type="email"
            placeholder="Re-enter your email"
            value={confirmEmail}
            onChange={(e) => setConfirmEmail(e.target.value)}
            required
            disabled={isLoading}
            className="bg-background border-input focus:border-accent focus:ring-accent"
          />
        </div>

        {/* Password Field */}
        <div className="space-y-2">
          <Label htmlFor="password" className="text-foreground font-medium">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="Create a password"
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

        {/* Confirm Password Field */}
        <div className="space-y-2">
          <Label htmlFor="confirmPassword" className="text-foreground font-medium">Confirm Password</Label>
          <div className="relative">
            <Input
              id="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              placeholder="Confirm your password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              disabled={isLoading}
              className="bg-background border-input focus:border-accent focus:ring-accent pr-10"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              tabIndex={-1}
            >
              {showConfirmPassword ? (
                <Eye className="h-4 w-4" />
              ) : (
                <EyeOff className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Submit Button */}
        <Button 
          type="submit" 
          className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Creating Account...
            </>
          ) : (
            "Sign Up"
          )}
        </Button>
      </form>
    </AuthCard>
  )
}
