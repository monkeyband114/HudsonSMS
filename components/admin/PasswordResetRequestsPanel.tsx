'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { AlertCircle, Clock, CheckCircle, Loader2, RefreshCw } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

interface PasswordResetRequest {
  id: string
  student_id: string
  user_id: string
  requested_at: string
  status: 'pending' | 'completed'
  completed_at?: string
  user?: {
    full_name: string
  }
}

export function PasswordResetRequestsPanel() {
  const [requests, setRequests] = useState<PasswordResetRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [processingId, setProcessingId] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const supabase = createClient()

  const fetchRequests = async () => {
    try {
      setError(null)
      const { data, error: err } = await supabase
        .from('password_reset_requests')
        .select('*, user:users!user_id(full_name)')
        .order('requested_at', { ascending: false })

      if (err) throw err
      setRequests(data || [])
    } catch (err: any) {
      setError(err.message || 'Failed to fetch reset requests')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchRequests()

    // Subscribe to changes
    const channel = supabase
      .channel('password_reset_requests')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'password_reset_requests',
        },
        () => {
          fetchRequests()
        }
      )
      .subscribe()

    return () => {
      channel.unsubscribe()
    }
  }, [supabase])

  const handleReset = async (requestId: string) => {
    try {
      setProcessingId(requestId)
      const response = await fetch('/api/admin/reset-student-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to reset password')
      }

      // Update local state
      setRequests((prev) =>
        prev.map((req) =>
          req.id === requestId
            ? {
                ...req,
                status: 'completed',
                completed_at: new Date().toISOString(),
              }
            : req
        )
      )
    } catch (err: any) {
      setError(err.message || 'Failed to reset password')
    } finally {
      setProcessingId(null)
    }
  }

  const pendingRequests = requests.filter((r) => r.status === 'pending')
  const completedRequests = requests.filter((r) => r.status === 'completed')

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Password Reset Requests</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle>Password Reset Requests</CardTitle>
          <CardDescription>
            {pendingRequests.length} pending {pendingRequests.length === 1 ? 'request' : 'requests'}
          </CardDescription>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setRefreshing(true)
            fetchRequests()
          }}
          disabled={refreshing}
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {pendingRequests.length === 0 && completedRequests.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <CheckCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>No password reset requests</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Pending Requests */}
            {pendingRequests.length > 0 && (
              <div className="space-y-3">
                <h4 className="font-semibold text-sm text-foreground">Pending Requests</h4>
                <div className="space-y-2">
                  {pendingRequests.map((request) => (
                    <div
                      key={request.id}
                      className="flex items-center justify-between p-3 border rounded-lg bg-yellow-50/50 border-yellow-200"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-sm">{request.user?.full_name || 'Unknown'}</p>
                          <Badge variant="outline" className="text-xs">
                            {request.student_id}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {new Date(request.requested_at).toLocaleString()}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => handleReset(request.id)}
                        disabled={processingId === request.id}
                      >
                        {processingId === request.id ? (
                          <>
                            <Loader2 className="h-3 w-3 animate-spin mr-1" />
                            Resetting...
                          </>
                        ) : (
                          'Reset Password'
                        )}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Completed Requests */}
            {completedRequests.length > 0 && (
              <div className="space-y-3">
                <h4 className="font-semibold text-sm text-foreground">Completed</h4>
                <div className="space-y-2">
                  {completedRequests.slice(0, 5).map((request) => (
                    <div
                      key={request.id}
                      className="flex items-center justify-between p-3 border rounded-lg bg-green-50/50 border-green-200 opacity-75"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-sm line-through">{request.user?.full_name || 'Unknown'}</p>
                          <Badge variant="outline" className="text-xs">
                            {request.student_id}
                          </Badge>
                          <Badge variant="secondary" className="text-xs">
                            Done
                          </Badge>
                        </div>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <CheckCircle className="h-3 w-3" />
                          {request.completed_at && new Date(request.completed_at).toLocaleString()}
                        </div>
                      </div>
                    </div>
                  ))}
                  {completedRequests.length > 5 && (
                    <p className="text-xs text-muted-foreground text-center">
                      +{completedRequests.length - 5} more completed
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
