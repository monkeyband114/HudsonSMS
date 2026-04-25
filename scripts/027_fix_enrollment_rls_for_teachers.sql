-- Add UPDATE and DELETE policies for teachers on student_enrollments
-- This fixes the "Remove student" button which was silently failing due to missing RLS policies

-- Allow teachers to update enrollments for students in their assigned classes
DROP POLICY IF EXISTS "teachers_update_class_enrollments" ON public.student_enrollments;
CREATE POLICY "teachers_update_class_enrollments" ON public.student_enrollments
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid()
      AND tca.class_id = student_enrollments.class_id
    )
  );

-- Allow teachers to delete enrollments for students in their assigned classes
DROP POLICY IF EXISTS "teachers_delete_class_enrollments" ON public.student_enrollments;
CREATE POLICY "teachers_delete_class_enrollments" ON public.student_enrollments
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid()
      AND tca.class_id = student_enrollments.class_id
    )
  );
