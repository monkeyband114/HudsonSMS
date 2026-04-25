-- Create class_subjects table to link subjects to classes
-- This allows teachers to add subjects to their classes

CREATE TABLE IF NOT EXISTS class_subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  added_by UUID REFERENCES users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(class_id, subject_id)
);

-- Enable RLS
ALTER TABLE class_subjects ENABLE ROW LEVEL SECURITY;

-- Policy: Teachers assigned to a class can view and manage subjects for that class
CREATE POLICY "Teachers can view subjects in their classes"
ON class_subjects FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM teacher_class_assignments tca
    WHERE tca.class_id = class_subjects.class_id
    AND tca.teacher_id = auth.uid()
  )
  OR
  EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = auth.uid()
    AND u.role = 'admin'
  )
);

CREATE POLICY "Teachers can add subjects to their classes"
ON class_subjects FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM teacher_class_assignments tca
    WHERE tca.class_id = class_subjects.class_id
    AND tca.teacher_id = auth.uid()
  )
  OR
  EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = auth.uid()
    AND u.role = 'admin'
  )
);

CREATE POLICY "Teachers can remove subjects from their classes"
ON class_subjects FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM teacher_class_assignments tca
    WHERE tca.class_id = class_subjects.class_id
    AND tca.teacher_id = auth.uid()
  )
  OR
  EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = auth.uid()
    AND u.role = 'admin'
  )
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_class_subjects_class_id ON class_subjects(class_id);
CREATE INDEX IF NOT EXISTS idx_class_subjects_subject_id ON class_subjects(subject_id);
