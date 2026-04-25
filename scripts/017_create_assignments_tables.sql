-- =====================================================
-- Assignments and Submissions Tables
-- =====================================================

-- =====================================================
-- 1. ASSIGNMENTS TABLE
-- Stores assignments created by teachers
-- =====================================================
CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  academic_session_id UUID NOT NULL REFERENCES public.academic_sessions(id) ON DELETE CASCADE,
  attachment_url TEXT,
  attachment_name TEXT,
  attachment_type TEXT,
  due_date TIMESTAMP WITH TIME ZONE NOT NULL,
  max_score INTEGER DEFAULT 100,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed', 'draft')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;

-- Admin: Full access
CREATE POLICY "admin_full_access_assignments" ON public.assignments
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

-- Teachers can view their own assignments
CREATE POLICY "teachers_view_own_assignments" ON public.assignments
  FOR SELECT
  USING (teacher_id = auth.uid());

-- Teachers can create assignments for their assigned subjects/classes
CREATE POLICY "teachers_create_assignments" ON public.assignments
  FOR INSERT
  WITH CHECK (
    teacher_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments tsa
      WHERE tsa.teacher_id = auth.uid() 
      AND tsa.subject_id = subject_id
      AND tsa.class_id = class_id
    )
  );

-- Teachers can update their own assignments
CREATE POLICY "teachers_update_own_assignments" ON public.assignments
  FOR UPDATE
  USING (teacher_id = auth.uid())
  WITH CHECK (teacher_id = auth.uid());

-- Teachers can delete their own assignments
CREATE POLICY "teachers_delete_own_assignments" ON public.assignments
  FOR DELETE
  USING (teacher_id = auth.uid());

-- Students can view assignments for their enrolled classes/subjects
CREATE POLICY "students_view_assignments" ON public.assignments
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.student_subject_enrollments sse
      WHERE sse.student_id = auth.uid()
      AND sse.subject_id = assignments.subject_id
      AND sse.class_id = assignments.class_id
      AND sse.academic_session_id = assignments.academic_session_id
      AND sse.status = 'active'
    )
    OR
    EXISTS (
      SELECT 1 FROM public.student_enrollments se
      WHERE se.student_id = auth.uid()
      AND se.class_id = assignments.class_id
      AND se.academic_session_id = assignments.academic_session_id
      AND se.status = 'active'
    )
  );

-- =====================================================
-- 2. ASSIGNMENT SUBMISSIONS TABLE
-- Stores student submissions for assignments
-- =====================================================
CREATE TABLE IF NOT EXISTS public.assignment_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  submission_text TEXT,
  attachment_url TEXT,
  attachment_name TEXT,
  attachment_type TEXT,
  submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  score INTEGER,
  graded_at TIMESTAMP WITH TIME ZONE,
  graded_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  feedback TEXT,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'graded', 'returned')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(assignment_id, student_id)
);

-- Enable RLS
ALTER TABLE public.assignment_submissions ENABLE ROW LEVEL SECURITY;

-- Admin: Full access
CREATE POLICY "admin_full_access_submissions" ON public.assignment_submissions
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

-- Teachers can view submissions for their assignments
CREATE POLICY "teachers_view_submissions" ON public.assignment_submissions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.assignments a
      WHERE a.id = assignment_submissions.assignment_id
      AND a.teacher_id = auth.uid()
    )
  );

-- Teachers can update submissions (for grading)
CREATE POLICY "teachers_update_submissions" ON public.assignment_submissions
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.assignments a
      WHERE a.id = assignment_submissions.assignment_id
      AND a.teacher_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.assignments a
      WHERE a.id = assignment_submissions.assignment_id
      AND a.teacher_id = auth.uid()
    )
  );

-- Students can view their own submissions
CREATE POLICY "students_view_own_submissions" ON public.assignment_submissions
  FOR SELECT
  USING (student_id = auth.uid());

-- Students can create submissions for assignments
CREATE POLICY "students_create_submissions" ON public.assignment_submissions
  FOR INSERT
  WITH CHECK (
    student_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM public.assignments a
      WHERE a.id = assignment_id
      AND a.status = 'active'
      AND (
        EXISTS (
          SELECT 1 FROM public.student_subject_enrollments sse
          WHERE sse.student_id = auth.uid()
          AND sse.subject_id = a.subject_id
          AND sse.class_id = a.class_id
          AND sse.academic_session_id = a.academic_session_id
          AND sse.status = 'active'
        )
        OR
        EXISTS (
          SELECT 1 FROM public.student_enrollments se
          WHERE se.student_id = auth.uid()
          AND se.class_id = a.class_id
          AND se.academic_session_id = a.academic_session_id
          AND se.status = 'active'
        )
      )
    )
  );

-- Students can update their own submissions (before grading)
CREATE POLICY "students_update_own_submissions" ON public.assignment_submissions
  FOR UPDATE
  USING (student_id = auth.uid() AND status = 'submitted')
  WITH CHECK (student_id = auth.uid() AND status = 'submitted');

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_assignments_teacher_id ON public.assignments(teacher_id);
CREATE INDEX IF NOT EXISTS idx_assignments_subject_id ON public.assignments(subject_id);
CREATE INDEX IF NOT EXISTS idx_assignments_class_id ON public.assignments(class_id);
CREATE INDEX IF NOT EXISTS idx_assignments_academic_session_id ON public.assignments(academic_session_id);
CREATE INDEX IF NOT EXISTS idx_assignments_status ON public.assignments(status);
CREATE INDEX IF NOT EXISTS idx_assignments_due_date ON public.assignments(due_date);

CREATE INDEX IF NOT EXISTS idx_submissions_assignment_id ON public.assignment_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_submissions_student_id ON public.assignment_submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_submissions_status ON public.assignment_submissions(status);

-- =====================================================
-- TRIGGERS FOR AUTO-UPDATING updated_at
-- =====================================================
DROP TRIGGER IF EXISTS update_assignments_updated_at ON public.assignments;
CREATE TRIGGER update_assignments_updated_at
  BEFORE UPDATE ON public.assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_submissions_updated_at ON public.assignment_submissions;
CREATE TRIGGER update_submissions_updated_at
  BEFORE UPDATE ON public.assignment_submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
