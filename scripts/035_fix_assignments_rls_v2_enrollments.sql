-- Fix assignments RLS to include student_enrollments_v2
-- Students enrolled via v2 table can now see their assignments

DROP POLICY IF EXISTS "students_view_assignments" ON public.assignments;

CREATE POLICY "students_view_assignments" ON public.assignments
  FOR SELECT USING (
    -- Student can view assignments for classes they're enrolled in (old v1 table)
    EXISTS (
      SELECT 1 FROM public.student_enrollments se
      WHERE se.student_id = auth.uid()
        AND se.class_id = assignments.class_id
        AND se.academic_session_id = assignments.academic_session_id
        AND se.status = 'active'
    )
    OR
    -- Student can view assignments for classes they're enrolled in (new v2 table)
    -- v2 uses session_id (not academic_session_id) and doesn't have a status column
    EXISTS (
      SELECT 1 FROM public.student_enrollments_v2 sev2
      INNER JOIN public.academic_sessions sess ON sev2.session_id = sess.id
      WHERE sev2.student_id = auth.uid()
        AND sev2.class_id = assignments.class_id
        AND sess.id = assignments.academic_session_id
    )
  );
