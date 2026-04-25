-- =====================================================
-- Subject Enrollments for Teachers
-- Allows teachers to enroll students in specific subjects
-- =====================================================

-- =====================================================
-- 1. STUDENT SUBJECT ENROLLMENTS TABLE
-- Links students to specific subjects within a class
-- =====================================================
CREATE TABLE IF NOT EXISTS public.student_subject_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  academic_session_id UUID REFERENCES public.academic_sessions(id) ON DELETE SET NULL,
  enrolled_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  enrollment_date DATE DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'dropped', 'completed')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  -- Prevent duplicate enrollment of same student to same subject in same class/session
  UNIQUE(student_id, subject_id, class_id, academic_session_id)
);

-- Enable RLS
ALTER TABLE public.student_subject_enrollments ENABLE ROW LEVEL SECURITY;

-- Admin: Full access
CREATE POLICY "admin_full_access_student_subject_enrollments" ON public.student_subject_enrollments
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

-- Teachers can view enrollments for subjects they teach
CREATE POLICY "teachers_view_subject_enrollments" ON public.student_subject_enrollments
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments tsa
      WHERE tsa.teacher_id = auth.uid() 
      AND tsa.subject_id = student_subject_enrollments.subject_id
      AND tsa.class_id = student_subject_enrollments.class_id
    )
  );

-- Teachers can insert enrollments for subjects they teach
CREATE POLICY "teachers_insert_subject_enrollments" ON public.student_subject_enrollments
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments tsa
      WHERE tsa.teacher_id = auth.uid() 
      AND tsa.subject_id = student_subject_enrollments.subject_id
      AND tsa.class_id = student_subject_enrollments.class_id
    )
  );

-- Teachers can update enrollments for subjects they teach (e.g., change status)
CREATE POLICY "teachers_update_subject_enrollments" ON public.student_subject_enrollments
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments tsa
      WHERE tsa.teacher_id = auth.uid() 
      AND tsa.subject_id = student_subject_enrollments.subject_id
      AND tsa.class_id = student_subject_enrollments.class_id
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments tsa
      WHERE tsa.teacher_id = auth.uid() 
      AND tsa.subject_id = student_subject_enrollments.subject_id
      AND tsa.class_id = student_subject_enrollments.class_id
    )
  );

-- Students can view their own subject enrollments
CREATE POLICY "students_view_own_subject_enrollments" ON public.student_subject_enrollments
  FOR SELECT
  USING (student_id = auth.uid());

-- =====================================================
-- 2. Allow teachers to read student users for enrollment purposes
-- =====================================================
DROP POLICY IF EXISTS "teachers_view_students_for_enrollment" ON public.users;
CREATE POLICY "teachers_view_students_for_enrollment" ON public.users
  FOR SELECT
  USING (
    role = 'student' 
    AND account_status = 'active'
    AND EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid()
    )
  );

-- =====================================================
-- 3. Allow teachers to view active academic sessions
-- =====================================================
DROP POLICY IF EXISTS "teachers_view_academic_sessions" ON public.academic_sessions;
CREATE POLICY "teachers_view_academic_sessions" ON public.academic_sessions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.users u 
      WHERE u.id = auth.uid() AND u.role IN ('teacher', 'admin')
    )
  );

-- =====================================================
-- 4. INDEXES FOR PERFORMANCE
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_student_id ON public.student_subject_enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_subject_id ON public.student_subject_enrollments(subject_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_class_id ON public.student_subject_enrollments(class_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_session_id ON public.student_subject_enrollments(academic_session_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_status ON public.student_subject_enrollments(status);

-- =====================================================
-- 5. TRIGGER FOR AUTO-UPDATING updated_at
-- =====================================================
DROP TRIGGER IF EXISTS update_student_subject_enrollments_updated_at ON public.student_subject_enrollments;
CREATE TRIGGER update_student_subject_enrollments_updated_at
  BEFORE UPDATE ON public.student_subject_enrollments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
