-- =====================================================
-- NORMALIZED SUBJECT MANAGEMENT SCHEMA
-- =====================================================
-- This migration normalizes the subjects schema so that:
-- 1. Subjects are created once (global list)
-- 2. Subjects are assigned to classes dynamically via class_subjects
-- 3. Teachers/admins can choose how many subjects apply to a class
-- =====================================================

-- STEP 1: Delete existing subject records (keep table structure for now)
DELETE FROM subjects;

-- STEP 2: Remove class_id from subjects table to make it global
-- Use CASCADE to drop all dependent objects (constraints, indexes, etc.)

-- Drop the column with CASCADE to remove all dependencies
ALTER TABLE subjects DROP COLUMN IF EXISTS class_id CASCADE;

-- Add subject_code column if it doesn't exist
ALTER TABLE subjects ADD COLUMN IF NOT EXISTS subject_code TEXT;

-- Add unique constraint on subject_name (global uniqueness)
ALTER TABLE subjects DROP CONSTRAINT IF EXISTS subjects_subject_name_key;
ALTER TABLE subjects ADD CONSTRAINT subjects_subject_name_key UNIQUE (subject_name);

-- STEP 3: Recreate class_subjects table with teacher support
-- First drop if exists to recreate with correct structure
DROP TABLE IF EXISTS class_subjects CASCADE;

CREATE TABLE class_subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES users(id) ON DELETE SET NULL,
  added_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE (class_id, subject_id, teacher_id)
);

-- Enable RLS
ALTER TABLE class_subjects ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Teachers can view subjects in their classes" ON class_subjects;
DROP POLICY IF EXISTS "Teachers can add subjects to their classes" ON class_subjects;
DROP POLICY IF EXISTS "Teachers can remove subjects from their classes" ON class_subjects;
DROP POLICY IF EXISTS "class_subjects_select" ON class_subjects;
DROP POLICY IF EXISTS "class_subjects_insert" ON class_subjects;
DROP POLICY IF EXISTS "class_subjects_delete" ON class_subjects;

-- Policy: Teachers assigned to a class can view subjects for that class
CREATE POLICY "class_subjects_select"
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

-- Policy: Teachers can add subjects to their classes
CREATE POLICY "class_subjects_insert"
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

-- Policy: Teachers can remove subjects from their classes
CREATE POLICY "class_subjects_delete"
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

-- Create indexes for faster lookups
CREATE INDEX IF NOT EXISTS idx_class_subjects_class_id ON class_subjects(class_id);
CREATE INDEX IF NOT EXISTS idx_class_subjects_subject_id ON class_subjects(subject_id);
CREATE INDEX IF NOT EXISTS idx_class_subjects_teacher_id ON class_subjects(teacher_id);

-- STEP 4: Update subjects table RLS policies to allow teachers to view all subjects
DROP POLICY IF EXISTS "admin_full_access_subjects" ON subjects;
DROP POLICY IF EXISTS "teachers_view_subjects" ON subjects;

-- Admin: Full access to subjects
CREATE POLICY "admin_full_access_subjects" ON subjects
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = auth.uid() AND u.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = auth.uid() AND u.role = 'admin'
  )
);

-- Teachers can view all subjects (to add them to classes)
CREATE POLICY "teachers_view_subjects" ON subjects
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = auth.uid() AND u.role = 'teacher'
  )
);

-- STEP 5: Seed default subjects (global list)
INSERT INTO subjects (subject_name, subject_code) VALUES
  ('English Language', 'ENG'),
  ('Mathematics', 'MTH'),
  ('Basic Science', 'BSC'),
  ('Social Studies', 'SST'),
  ('Christian Religious Studies', 'CRS'),
  ('Islamic Religious Studies', 'IRS'),
  ('Civic Education', 'CVE'),
  ('Physical and Health Education', 'PHE'),
  ('Agricultural Science', 'AGR'),
  ('Home Economics', 'HEC'),
  ('Creative Arts', 'CRA'),
  ('Music', 'MUS'),
  ('Computer Studies', 'ICT'),
  ('French', 'FRE'),
  ('Yoruba', 'YOR'),
  ('Igbo', 'IGB'),
  ('Hausa', 'HAU'),
  ('Handwriting', 'HWR'),
  ('Quantitative Reasoning', 'QTR'),
  ('Verbal Reasoning', 'VBR'),
  ('Phonics', 'PHO'),
  ('Numeracy', 'NUM'),
  ('Literacy', 'LIT'),
  ('Rhymes and Songs', 'RHS'),
  ('Colouring and Drawing', 'CLD')
ON CONFLICT (subject_name) DO NOTHING;
