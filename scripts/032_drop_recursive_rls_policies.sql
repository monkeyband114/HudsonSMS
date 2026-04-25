-- 032: Drop the recursive RLS policies added in migration 031
-- These policies caused infinite recursion:
--   teacher_class_assignments -> student_enrollments -> teacher_class_assignments
-- They are no longer needed as the my-class and results pages
-- were reverted back to v94.

DROP POLICY IF EXISTS students_view_class_teachers ON teacher_class_assignments;
DROP POLICY IF EXISTS students_view_class_subjects ON class_subjects;
DROP POLICY IF EXISTS students_view_subject_teachers ON teacher_subject_assignments;

-- Also rebuild the report card policy cleanly (drop old, recreate)
-- to ensure it only uses student_id = auth.uid() with no recursion.
DROP POLICY IF EXISTS students_view_own_report_cards ON primary_report_cards;

CREATE POLICY students_view_own_report_cards
  ON primary_report_cards
  FOR SELECT
  TO authenticated
  USING (student_id = auth.uid());
