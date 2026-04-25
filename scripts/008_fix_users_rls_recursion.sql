-- =====================================================
-- Fix RLS Infinite Recursion on Users Table
-- The issue: policies on users table query users table
-- causing infinite recursion
-- Solution: Use auth.jwt() to get role from JWT metadata
-- =====================================================

-- Drop all existing policies on users table
DROP POLICY IF EXISTS "admin_full_access_users" ON public.users;
DROP POLICY IF EXISTS "users_select_own" ON public.users;
DROP POLICY IF EXISTS "users_update_own" ON public.users;
DROP POLICY IF EXISTS "users_insert_own" ON public.users;
DROP POLICY IF EXISTS "authenticated_read_users" ON public.users;

-- Create a helper function to check admin role from JWT (no table query)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN COALESCE(
    (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin',
    FALSE
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Create a helper function to get current user role from JWT
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS TEXT AS $$
BEGIN
  RETURN COALESCE(
    auth.jwt() -> 'user_metadata' ->> 'role',
    'student'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Admin: Full read/write access (using JWT, no recursion)
CREATE POLICY "admin_full_access_users" ON public.users
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Any authenticated user can read their own profile
CREATE POLICY "users_select_own" ON public.users
  FOR SELECT
  USING (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "users_update_own" ON public.users
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Users can insert their own profile (for initial creation)
CREATE POLICY "users_insert_own" ON public.users
  FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Teachers can read students for enrollment purposes
CREATE POLICY "teachers_read_students" ON public.users
  FOR SELECT
  USING (
    public.get_current_user_role() = 'teacher' 
    AND role = 'student' 
    AND account_status = 'active'
  );

-- =====================================================
-- Fix other tables that had the same issue
-- =====================================================

-- Classes
DROP POLICY IF EXISTS "admin_full_access_classes" ON public.classes;
CREATE POLICY "admin_full_access_classes" ON public.classes
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Also allow teachers to read classes
DROP POLICY IF EXISTS "teachers_read_classes" ON public.classes;
CREATE POLICY "teachers_read_classes" ON public.classes
  FOR SELECT
  USING (public.get_current_user_role() = 'teacher');

-- Subjects
DROP POLICY IF EXISTS "admin_full_access_subjects" ON public.subjects;
CREATE POLICY "admin_full_access_subjects" ON public.subjects
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Also allow teachers to read subjects  
DROP POLICY IF EXISTS "teachers_read_subjects" ON public.subjects;
CREATE POLICY "teachers_read_subjects" ON public.subjects
  FOR SELECT
  USING (public.get_current_user_role() = 'teacher');

-- Academic Sessions
DROP POLICY IF EXISTS "admin_full_access_academic_sessions" ON public.academic_sessions;
CREATE POLICY "admin_full_access_academic_sessions" ON public.academic_sessions
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Allow teachers and students to read sessions
DROP POLICY IF EXISTS "authenticated_read_sessions" ON public.academic_sessions;
CREATE POLICY "authenticated_read_sessions" ON public.academic_sessions
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- Fees
DROP POLICY IF EXISTS "admin_full_access_fees" ON public.fees;
CREATE POLICY "admin_full_access_fees" ON public.fees
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Notices
DROP POLICY IF EXISTS "admin_full_access_notices" ON public.notices;
CREATE POLICY "admin_full_access_notices" ON public.notices
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Allow reading published notices
DROP POLICY IF EXISTS "read_published_notices" ON public.notices;
CREATE POLICY "read_published_notices" ON public.notices
  FOR SELECT
  USING (is_published = TRUE);

-- Messages
DROP POLICY IF EXISTS "admin_full_access_messages" ON public.messages;
CREATE POLICY "admin_full_access_messages" ON public.messages
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Fix messages view policy
DROP POLICY IF EXISTS "users_view_own_messages" ON public.messages;
CREATE POLICY "users_view_own_messages" ON public.messages
  FOR SELECT
  USING (
    sender_id = auth.uid() 
    OR recipient_id = auth.uid()
    OR recipient_type = 'all'
    OR recipient_type = public.get_current_user_role()
  );

-- =====================================================
-- Fix teacher assignments tables
-- =====================================================

-- Teacher class assignments
DROP POLICY IF EXISTS "admin_full_access_teacher_class_assignments" ON public.teacher_class_assignments;
CREATE POLICY "admin_full_access_teacher_class_assignments" ON public.teacher_class_assignments
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "teachers_view_own_class_assignments" ON public.teacher_class_assignments;
CREATE POLICY "teachers_view_own_class_assignments" ON public.teacher_class_assignments
  FOR SELECT
  USING (teacher_id = auth.uid());

-- Teacher subject assignments
DROP POLICY IF EXISTS "admin_full_access_teacher_subject_assignments" ON public.teacher_subject_assignments;
CREATE POLICY "admin_full_access_teacher_subject_assignments" ON public.teacher_subject_assignments
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "teachers_view_own_subject_assignments" ON public.teacher_subject_assignments;
CREATE POLICY "teachers_view_own_subject_assignments" ON public.teacher_subject_assignments
  FOR SELECT
  USING (teacher_id = auth.uid());

-- Student enrollments
DROP POLICY IF EXISTS "admin_full_access_student_enrollments" ON public.student_enrollments;
CREATE POLICY "admin_full_access_student_enrollments" ON public.student_enrollments
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "teachers_view_class_enrollments" ON public.student_enrollments;
CREATE POLICY "teachers_view_class_enrollments" ON public.student_enrollments
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() 
      AND tca.class_id = student_enrollments.class_id
    )
  );

DROP POLICY IF EXISTS "teachers_insert_class_enrollments" ON public.student_enrollments;
CREATE POLICY "teachers_insert_class_enrollments" ON public.student_enrollments
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() 
      AND tca.class_id = student_enrollments.class_id
    )
  );

DROP POLICY IF EXISTS "students_view_own_enrollments" ON public.student_enrollments;
CREATE POLICY "students_view_own_enrollments" ON public.student_enrollments
  FOR SELECT
  USING (student_id = auth.uid());

-- Student subject enrollments (from 007 migration)
DROP POLICY IF EXISTS "admin_full_access_subject_enrollments" ON public.student_subject_enrollments;
CREATE POLICY "admin_full_access_subject_enrollments" ON public.student_subject_enrollments
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
