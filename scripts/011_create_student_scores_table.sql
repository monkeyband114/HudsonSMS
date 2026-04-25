-- =====================================================
-- Student Scores Table
-- Stores CA1, CA2, and Exam scores for students
-- =====================================================

-- =====================================================
-- 1. STUDENT SCORES TABLE
-- Stores continuous assessment and exam scores per student per subject
-- =====================================================
CREATE TABLE IF NOT EXISTS public.student_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  academic_session_id UUID NOT NULL REFERENCES public.academic_sessions(id) ON DELETE CASCADE,
  term TEXT NOT NULL CHECK (term IN ('First', 'Second', 'Third')),
  ca1 DECIMAL(4, 1) CHECK (ca1 >= 0 AND ca1 <= 20),
  ca2 DECIMAL(4, 1) CHECK (ca2 >= 0 AND ca2 <= 20),
  exam DECIMAL(4, 1) CHECK (exam >= 0 AND exam <= 60),
  entered_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  is_finalized BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  -- Prevent duplicate scores for same student/subject/class/session/term
  UNIQUE(student_id, subject_id, class_id, academic_session_id, term)
);

-- Enable RLS
ALTER TABLE public.student_scores ENABLE ROW LEVEL SECURITY;

-- Admin: Full access
CREATE POLICY "admin_full_access_student_scores" ON public.student_scores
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

-- Teachers can view scores for subjects they teach
CREATE POLICY "teachers_view_student_scores" ON public.student_scores
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments tsa
      WHERE tsa.teacher_id = auth.uid() 
      AND tsa.subject_id = student_scores.subject_id
      AND tsa.class_id = student_scores.class_id
    )
  );

-- Teachers can insert scores for subjects they teach (if not finalized)
CREATE POLICY "teachers_insert_student_scores" ON public.student_scores
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments tsa
      WHERE tsa.teacher_id = auth.uid() 
      AND tsa.subject_id = student_scores.subject_id
      AND tsa.class_id = student_scores.class_id
    )
  );

-- Teachers can update scores for subjects they teach (if not finalized)
CREATE POLICY "teachers_update_student_scores" ON public.student_scores
  FOR UPDATE
  USING (
    is_finalized = FALSE
    AND EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments tsa
      WHERE tsa.teacher_id = auth.uid() 
      AND tsa.subject_id = student_scores.subject_id
      AND tsa.class_id = student_scores.class_id
    )
  )
  WITH CHECK (
    is_finalized = FALSE
    AND EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments tsa
      WHERE tsa.teacher_id = auth.uid() 
      AND tsa.subject_id = student_scores.subject_id
      AND tsa.class_id = student_scores.class_id
    )
  );

-- Students can view their own scores
CREATE POLICY "students_view_own_scores" ON public.student_scores
  FOR SELECT
  USING (student_id = auth.uid());

-- =====================================================
-- 2. INDEXES FOR PERFORMANCE
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_student_scores_student_id ON public.student_scores(student_id);
CREATE INDEX IF NOT EXISTS idx_student_scores_subject_id ON public.student_scores(subject_id);
CREATE INDEX IF NOT EXISTS idx_student_scores_class_id ON public.student_scores(class_id);
CREATE INDEX IF NOT EXISTS idx_student_scores_session_id ON public.student_scores(academic_session_id);
CREATE INDEX IF NOT EXISTS idx_student_scores_term ON public.student_scores(term);
CREATE INDEX IF NOT EXISTS idx_student_scores_is_finalized ON public.student_scores(is_finalized);

-- =====================================================
-- 3. TRIGGER FOR AUTO-UPDATING updated_at
-- =====================================================
DROP TRIGGER IF EXISTS update_student_scores_updated_at ON public.student_scores;
CREATE TRIGGER update_student_scores_updated_at
  BEFORE UPDATE ON public.student_scores
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
