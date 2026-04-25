-- =====================================================
-- Fix assignments INSERT RLS policy for class teachers
-- The original policy only checked teacher_subject_assignments,
-- blocking class teachers who access subjects via class_subjects.
-- =====================================================

-- Drop the old restrictive INSERT policy
DROP POLICY IF EXISTS "teachers_create_assignments" ON public.assignments;

-- New policy: allow insert if teacher owns the row AND is either:
--   (a) assigned to that subject in that class via teacher_subject_assignments, OR
--   (b) a class teacher for that class via teacher_class_assignments
CREATE POLICY "teachers_create_assignments" ON public.assignments
  FOR INSERT
  WITH CHECK (
    teacher_id = auth.uid()
    AND (
      -- Subject teacher: directly assigned to this subject in this class
      EXISTS (
        SELECT 1 FROM public.teacher_subject_assignments tsa
        WHERE tsa.teacher_id = auth.uid()
          AND tsa.subject_id = assignments.subject_id
          AND tsa.class_id  = assignments.class_id
      )
      OR
      -- Class teacher: assigned as class teacher for this class
      EXISTS (
        SELECT 1 FROM public.teacher_class_assignments tca
        WHERE tca.teacher_id    = auth.uid()
          AND tca.class_id      = assignments.class_id
          AND tca.is_class_teacher = true
      )
      OR
      -- Fallback: any teacher assignment to this class
      EXISTS (
        SELECT 1 FROM public.teacher_class_assignments tca
        WHERE tca.teacher_id = auth.uid()
          AND tca.class_id   = assignments.class_id
      )
    )
  );

-- Also fix the SELECT policy so class teachers can view all assignments in their class
DROP POLICY IF EXISTS "teachers_view_own_assignments" ON public.assignments;

CREATE POLICY "teachers_view_own_assignments" ON public.assignments
  FOR SELECT
  USING (
    teacher_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id     = auth.uid()
        AND tca.class_id       = assignments.class_id
        AND tca.is_class_teacher = true
    )
  );
