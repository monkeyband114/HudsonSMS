'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ArrowLeft, CheckCircle, AlertCircle, Loader2 } from 'lucide-react'

export default function ForgotPasswordPage() {
  const router = useRouter()
  const [studentId, setStudentId] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(false)

    try {
      if (!studentId.trim()) {
        throw new Error('Please enter your Student ID')
      }

      const response = await fetch('/api/student/request-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: studentId.trim() }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to request password reset')
      }

      setSuccess(true)
      setStudentId('')

      // Redirect after success
      setTimeout(() => {
        router.push('/student-login')
      }, 3000)
    } catch (err: any) {
      setError(err.message || 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Back Button */}
        <Link href="/student-login" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6">
          <ArrowLeft className="h-4 w-4" />
          Back to Login
        </Link>

        <Card className="shadow-lg">
          <CardHeader className="space-y-2">
            <CardTitle className="text-2xl">Reset Password</CardTitle>
            <CardDescription>
              Enter your Student ID to request a password reset. An admin will process your request.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            {success ? (
              <div className="space-y-4">
                <Alert className="border-green-200 bg-green-50">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-800">
                    Password reset request submitted successfully. An admin will reset your password shortly. You will receive a notification once it&apos;s done.
                  </AlertDescription>
                </Alert>
                <div className="text-sm text-muted-foreground text-center">
                  Redirecting you to login in a few seconds...
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <Alert className="border-red-200 bg-red-50">
                    <AlertCircle className="h-4 w-4 text-red-600" />
                    <AlertDescription className="text-red-800">{error}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-2">
                  <label className="text-sm font-medium">Student ID</label>
                  <Input
                    type="text"
                    placeholder="Enter your Student ID (e.g., STU001)"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    disabled={loading}
                    className="h-10"
                  />
                  <p className="text-xs text-muted-foreground">
                    Your Student ID can be found in your admission letter or class roster.
                  </p>
                </div>

                <Button
                  type="submit"
                  disabled={loading || !studentId.trim()}
                  className="w-full h-10"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    'Submit Reset Request'
                  )}
                </Button>
              </form>
            )}

            <div className="pt-4 border-t space-y-2 text-center text-sm text-muted-foreground">
              <p>Remember your password?</p>
              <Link
                href="/student-login"
                className="font-medium text-primary hover:underline"
              >
                Return to Login
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
