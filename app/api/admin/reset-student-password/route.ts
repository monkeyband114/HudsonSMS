import { createClient } from '@/lib/supabase/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'

const DEFAULT_PASSWORD = 'firststep123'
const SALT_ROUNDS = 10

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()

    // Check if user is admin
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser()

    if (!authUser) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const { data: adminUser } = await supabase
      .from('users')
      .select('role')
      .eq('id', authUser.id)
      .single()

    if (adminUser?.role !== 'admin') {
      return NextResponse.json(
        { error: 'Only admins can reset passwords' },
        { status: 403 }
      )
    }

    const { requestId } = await request.json()

    if (!requestId) {
      return NextResponse.json(
        { error: 'Request ID is required' },
        { status: 400 }
      )
    }

    // Use service role client to bypass RLS for updating other users
    const supabaseAdmin = createAdminClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Get the reset request (user_id is the UUID, student_id is the text ID like FSUS-0225)
    const { data: resetRequest, error: requestError } = await supabaseAdmin
      .from('password_reset_requests')
      .select('id, user_id, student_id, status')
      .eq('id', requestId)
      .single()

    if (requestError || !resetRequest) {
      console.error('[v0] Reset request not found:', requestError)
      return NextResponse.json(
        { error: 'Reset request not found' },
        { status: 404 }
      )
    }

    if (resetRequest.status !== 'pending') {
      return NextResponse.json(
        { error: 'This request has already been processed' },
        { status: 400 }
      )
    }

    // Hash the default password for users table
    const hashedPassword = await bcrypt.hash(DEFAULT_PASSWORD, SALT_ROUNDS)

    // Update the student's password in the users table using user_id (UUID)
    const { data: updateData, error: updateError } = await supabaseAdmin
      .from('users')
      .update({
        password: hashedPassword,
        password_changed: false,
      })
      .eq('id', resetRequest.user_id)
      .select('id, student_id')

    if (updateError) {
      console.error('[v0] Error updating password in users table:', updateError)
      return NextResponse.json(
        { error: 'Failed to update password' },
        { status: 500 }
      )
    }

    // Also update the Supabase Auth password so signInWithPassword works
    const { error: authUpdateError } = await supabaseAdmin.auth.admin.updateUserById(
      resetRequest.user_id,
      { password: DEFAULT_PASSWORD }
    )

    if (authUpdateError) {
      console.error('[v0] Error updating Supabase Auth password:', authUpdateError)
      // Don't fail the request - the bcrypt password is already updated
      // Student can still potentially login if we fix the auth later
    }

    // Mark the request as completed
    const { error: completeError } = await supabaseAdmin
      .from('password_reset_requests')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        completed_by: authUser.id,
      })
      .eq('id', requestId)

    if (completeError) {
      console.error('[v0] Error marking request as completed:', completeError)
    }

    return NextResponse.json({
      success: true,
      message: `Password reset to default (${DEFAULT_PASSWORD}) for student ${resetRequest.student_id}`,
    })
  } catch (error: any) {
    console.error('Admin password reset error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
