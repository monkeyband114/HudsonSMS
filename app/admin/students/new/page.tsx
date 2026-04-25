"use client"

import React, { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { ArrowLeft, Loader2, Save, Copy, Check, Plus } from "lucide-react"

interface GeneratedCredentials {
  studentId: string
  password: string
}

export default function AddStudentPage() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fullName, setFullName] = useState("")
  const [credentials, setCredentials] = useState<GeneratedCredentials | null>(null)
  const [copiedField, setCopiedField] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!fullName.trim()) {
      setError("Student full name is required")
      return
    }

    setIsLoading(true)

    try {
      const response = await fetch("/api/admin/bulk-add-students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentNames: [fullName.trim()] })
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || "Failed to create student")
      }

      if (result.errors && result.errors.length > 0) {
        throw new Error(result.errors[0].error || "Failed to create student")
      }

      if (result.details && result.details.length > 0) {
        setCredentials({
          studentId: result.details[0].student_id,
          password: result.details[0].temporary_password
        })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text)
    setCopiedField(field)
    setTimeout(() => setCopiedField(null), 2000)
  }

  const handleCreateAnother = () => {
    setFullName("")
    setCredentials(null)
    setError(null)
  }

  if (credentials) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Link href="/admin/students">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h2 className="text-2xl font-bold text-foreground">Student Created Successfully</h2>
            <p className="text-muted-foreground">Share these credentials with the student</p>
          </div>
        </div>

        <Card className="max-w-2xl border-green-200 bg-green-50">
          <CardHeader>
            <CardTitle className="text-green-900">Student Credentials</CardTitle>
            <CardDescription className="text-green-800">
              Save these details securely. The student will use their Student ID and password to log in.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label className="text-foreground">Student ID</Label>
              <div className="flex items-center gap-2">
                <div className="flex-1 px-4 py-3 bg-white border border-green-200 rounded-md font-mono text-lg font-semibold text-foreground">
                  {credentials.studentId}
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => copyToClipboard(credentials.studentId, "studentId")}
                  className="border-green-200"
                >
                  {copiedField === "studentId" ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-foreground">Default Password</Label>
              <div className="flex items-center gap-2">
                <div className="flex-1 px-4 py-3 bg-white border border-green-200 rounded-md font-mono text-lg font-semibold text-foreground">
                  {credentials.password}
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => copyToClipboard(credentials.password, "password")}
                  className="border-green-200"
                >
                  {copiedField === "password" ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-sm text-green-800 mt-2">Student should change password on first login</p>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <Button onClick={handleCreateAnother} className="bg-green-600 hover:bg-green-700">
                <Plus className="mr-2 h-4 w-4" />
                Create Another Student
              </Button>
              <Link href="/admin/students" className="flex-1">
                <Button variant="outline" className="w-full border-green-200">
                  Back to Students List
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/admin/students">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h2 className="text-2xl font-bold text-foreground">Add New Student</h2>
          <p className="text-muted-foreground">Create a new student account quickly and easily</p>
        </div>
      </div>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Student Information</CardTitle>
          <CardDescription>
            Enter the student&apos;s full name. Student ID and password will be generated automatically. No email required.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="p-3 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="full_name">Full Name *</Label>
              <Input
                id="full_name"
                placeholder="Enter student's full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                disabled={isLoading}
                autoFocus
                className="text-base"
              />
              <p className="text-xs text-muted-foreground">
                Student ID and password will be auto-generated. Email is optional and can be added later.
              </p>
            </div>

            <div className="flex gap-4">
              <Button type="submit" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    Create Student
                  </>
                )}
              </Button>
              <Link href="/admin/students">
                <Button type="button" variant="outline" disabled={isLoading}>
                  Cancel
                </Button>
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
