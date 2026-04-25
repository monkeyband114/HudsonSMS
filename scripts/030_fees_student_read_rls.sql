-- Allow students to read fee records for their own enrolled class
-- This is needed for the student dashboard to show the fee amount for their class

ALTER TABLE fees ENABLE ROW LEVEL SECURITY;

-- Drop if exists to avoid duplicate errors
DROP POLICY IF EXISTS students_view_class_fees ON fees;

CREATE POLICY students_view_class_fees ON fees
  FOR SELECT
  TO authenticated
  USING (
    class_id IN (
      SELECT class_id FROM student_enrollments
      WHERE student_id = auth.uid()
        AND status = 'active'
    )
  );
