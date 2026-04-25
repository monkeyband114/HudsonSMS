-- =====================================================
-- Fix RLS Policies for Assignment Tables
-- Uses auth.jwt() instead of querying users table
-- =====================================================

-- =====================================================
-- 1. FIX TEACHER CLASS ASSIGNMENTS POLICIES
-- =====================================================
DROP POLICY IF EXISTS "admin_full_access_teacher_class_assignments" ON public.teacher_class_assignments;

CREATE POLICY "admin_full_access_teacher_class_assignments" ON public.teacher_class_assignments
  FOR ALL
  USING (
    (auth.jwt() ->> 'role') = 'admin' 
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  WITH CHECK (
    (auth.jwt() ->> 'role') = 'admin' 
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

-- =====================================================
-- 2. FIX TEACHER SUBJECT ASSIGNMENTS POLICIES
-- =====================================================
DROP POLICY IF EXISTS "admin_full_access_teacher_subject_assignments" ON public.teacher_subject_assignments;

CREATE POLICY "admin_full_access_teacher_subject_assignments" ON public.teacher_subject_assignments
  FOR ALL
  USING (
    (auth.jwt() ->> 'role') = 'admin' 
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  WITH CHECK (
    (auth.jwt() ->> 'role') = 'admin' 
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

-- =====================================================
-- 3. FIX STUDENT ENROLLMENTS POLICIES
-- =====================================================
DROP POLICY IF EXISTS "admin_full_access_student_enrollments" ON public.student_enrollments;

CREATE POLICY "admin_full_access_student_enrollments" ON public.student_enrollments
  FOR ALL
  USING (
    (auth.jwt() ->> 'role') = 'admin' 
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  WITH CHECK (
    (auth.jwt() ->> 'role') = 'admin' 
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

-- =====================================================
-- 4. FIX STUDENT SUBJECT ENROLLMENTS POLICIES
-- =====================================================
DROP POLICY IF EXISTS "admin_full_access_subject_enrollments" ON public.student_subject_enrollments;

CREATE POLICY "admin_full_access_subject_enrollments" ON public.student_subject_enrollments
  FOR ALL
  USING (
    (auth.jwt() ->> 'role') = 'admin' 
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  WITH CHECK (
    (auth.jwt() ->> 'role') = 'admin' 
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

-- =====================================================
-- 5. FIX CLASSES POLICIES
-- =====================================================
DROP POLICY IF EXISTS "admin_full_access_classes" ON public.classes;
CREATE POLICY "admin_full_access_classes" ON public.classes
  FOR ALL
  USING (
    (auth.jwt() ->> 'role') = 'admin' 
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  WITH CHECK (
    (auth.jwt() ->> 'role') = 'admin' 
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

-- =====================================================
-- 6. FIX SUBJECTS POLICIES
-- =====================================================
DROP POLICY IF EXISTS "admin_full_access_subjects" ON public.subjects;
CREATE POLICY "admin_full_access_subjects" ON public.subjects
  FOR ALL
  USING (
    (auth.jwt() ->> 'role') = 'admin' 
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  WITH CHECK (
    (auth.jwt() ->> 'role') = 'admin' 
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

-- =====================================================
-- 7. FIX ACADEMIC SESSIONS POLICIES
-- =====================================================
DROP POLICY IF EXISTS "admin_full_access_academic_sessions" ON public.academic_sessions;
CREATE POLICY "admin_full_access_academic_sessions" ON public.academic_sessions
  FOR ALL
  USING (
    (auth.jwt() ->> 'role') = 'admin' 
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  )
  WITH CHECK (
    (auth.jwt() ->> 'role') = 'admin' 
    OR (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

-- Allow all authenticated users to view academic sessions
DROP POLICY IF EXISTS "anyone_view_academic_sessions" ON public.academic_sessions;
CREATE POLICY "anyone_view_academic_sessions" ON public.academic_sessions
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- =====================================================
-- 9. ALLOW AUTHENTICATED USERS TO VIEW CLASSES
-- =====================================================
DROP POLICY IF EXISTS "authenticated_view_classes" ON public.classes;
CREATE POLICY "authenticated_view_classes" ON public.classes
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- =====================================================
-- 10. ALLOW AUTHENTICATED USERS TO VIEW SUBJECTS
-- =====================================================
DROP POLICY IF EXISTS "authenticated_view_subjects" ON public.subjects;
CREATE POLICY "authenticated_view_subjects" ON public.subjects
  FOR SELECT
  USING (auth.uid() IS NOT NULL);
