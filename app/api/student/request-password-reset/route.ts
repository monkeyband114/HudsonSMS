import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { studentId } = await request.json()

    if (!studentId || typeof studentId !== 'string') {
      return NextResponse.json(
        { error: 'Student ID is required' },
        { status: 400 }
      )
    }

    // Use service role key to bypass RLS for unauthenticated requests
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Check if student exists
    const { data: student, error: studentError } = await supabase
      .from('users')
      .select('id, full_name, student_id')
      .eq('student_id', studentId.trim().toUpperCase())
      .eq('role', 'student')
      .maybeSingle()

    if (studentError) {
      console.error('Error looking up student:', studentError)
      return NextResponse.json(
        { error: 'Failed to look up student' },
        { status: 500 }
      )
    }

    if (!student) {
      return NextResponse.json(
        { error: 'Student ID not found. Please check and try again.' },
        { status: 404 }
      )
    }

    // Check if there's already a pending request
    const { data: existingRequest } = await supabase
      .from('password_reset_requests')
      .select('id')
      .eq('user_id', student.id)
      .eq('status', 'pending')
      .maybeSingle()

    if (existingRequest) {
      return NextResponse.json(
        { error: 'A password reset request is already pending. Please wait for admin approval.' },
        { status: 400 }
      )
    }

    // Create password reset request
    // student_id is text (the student ID like FSUS-0225), user_id is UUID
    const { data: resetRequest, error: insertError } = await supabase
      .from('password_reset_requests')
      .insert({
        user_id: student.id,
        student_id: student.student_id,
        requested_at: new Date().toISOString(),
        status: 'pending',
      })
      .select()
      .single()

    if (insertError) {
      console.error('Error creating reset request:', insertError)
      return NextResponse.json(
        { error: 'Failed to create reset request' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Password reset request submitted successfully',
      requestId: resetRequest.id,
    })
  } catch (error: any) {
    console.error('Password reset request error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
