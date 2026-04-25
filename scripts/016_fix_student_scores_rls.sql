-- =====================================================
-- Fix RLS Policies for student_scores table
-- Update policies to use class_subjects instead of teacher_subject_assignments
-- =====================================================

-- Drop existing teacher-related policies
DROP POLICY IF EXISTS "teachers_view_student_scores" ON public.student_scores;
DROP POLICY IF EXISTS "teachers_insert_student_scores" ON public.student_scores;
DROP POLICY IF EXISTS "teachers_update_student_scores" ON public.student_scores;

-- Teachers can view scores for subjects they teach (using class_subjects)
CREATE POLICY "teachers_view_student_scores" ON public.student_scores
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.class_subjects cs
      WHERE cs.teacher_id = auth.uid() 
      AND cs.subject_id = student_scores.subject_id
      AND cs.class_id = student_scores.class_id
    )
  );

-- Teachers can insert scores for subjects they teach (using class_subjects)
CREATE POLICY "teachers_insert_student_scores" ON public.student_scores
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.class_subjects cs
      WHERE cs.teacher_id = auth.uid() 
      AND cs.subject_id = student_scores.subject_id
      AND cs.class_id = student_scores.class_id
    )
  );

-- Teachers can update scores for subjects they teach (if not finalized)
CREATE POLICY "teachers_update_student_scores" ON public.student_scores
  FOR UPDATE
  USING (
    is_finalized = FALSE
    AND EXISTS (
      SELECT 1 FROM public.class_subjects cs
      WHERE cs.teacher_id = auth.uid() 
      AND cs.subject_id = student_scores.subject_id
      AND cs.class_id = student_scores.class_id
    )
  )
  WITH CHECK (
    is_finalized = FALSE
    AND EXISTS (
      SELECT 1 FROM public.class_subjects cs
      WHERE cs.teacher_id = auth.uid() 
      AND cs.subject_id = student_scores.subject_id
      AND cs.class_id = student_scores.class_id
    )
  );
