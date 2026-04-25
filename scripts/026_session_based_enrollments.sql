-- =====================================================
-- SESSION-BASED STUDENT ENROLLMENT SYSTEM
-- Decouples students from sessions via enrollment table
-- =====================================================

-- Create simplified session-based enrollment table
-- Students remain permanent in users table
-- Enrollment determines which class they belong to PER SESSION

CREATE TABLE IF NOT EXISTS public.student_enrollments_v2 (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES public.academic_sessions(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(student_id, session_id)
);

-- Enable RLS
ALTER TABLE public.student_enrollments_v2 ENABLE ROW LEVEL SECURITY;

-- Admin: Full access
CREATE POLICY "admin_full_access_student_enrollments_v2" ON public.student_enrollments_v2
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.users u 
      WHERE u.id = auth.uid() AND u.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u 
      WHERE u.id = auth.uid() AND u.role = 'admin'
    )
  );

-- Teachers can view enrollments for their assigned classes
CREATE POLICY "teachers_view_enrollments_v2" ON public.student_enrollments_v2
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() 
      AND tca.class_id = student_enrollments_v2.class_id
    )
  );

-- Teachers can insert enrollments for their assigned classes
CREATE POLICY "teachers_insert_enrollments_v2" ON public.student_enrollments_v2
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() 
      AND tca.class_id = student_enrollments_v2.class_id
    )
  );

-- Teachers can update enrollments for their assigned classes
CREATE POLICY "teachers_update_enrollments_v2" ON public.student_enrollments_v2
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() 
      AND tca.class_id = student_enrollments_v2.class_id
    )
  );

-- Teachers can delete enrollments for their assigned classes
CREATE POLICY "teachers_delete_enrollments_v2" ON public.student_enrollments_v2
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() 
      AND tca.class_id = student_enrollments_v2.class_id
    )
  );

-- Students can view their own enrollments
CREATE POLICY "students_view_own_enrollments_v2" ON public.student_enrollments_v2
  FOR SELECT
  USING (student_id = auth.uid());

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_student_enrollments_v2_student_id ON public.student_enrollments_v2(student_id);
CREATE INDEX IF NOT EXISTS idx_student_enrollments_v2_class_id ON public.student_enrollments_v2(class_id);
CREATE INDEX IF NOT EXISTS idx_student_enrollments_v2_session_id ON public.student_enrollments_v2(session_id);
CREATE INDEX IF NOT EXISTS idx_student_enrollments_v2_student_session ON public.student_enrollments_v2(student_id, session_id);

-- =====================================================
-- NOTES
-- =====================================================
-- Students persist across sessions (permanent in users table)
-- Only their enrollment changes per session via this table
-- UNIQUE(student_id, session_id) ensures one enrollment per student per session
-- ON DELETE CASCADE ensures clean removal when students or sessions are deleted
