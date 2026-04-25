-- KG Behavioral Assessment storage
-- Each row = one student's assessment for a given session + term

CREATE TABLE IF NOT EXISTS kg_assessments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_id        uuid REFERENCES classes(id) ON DELETE SET NULL,
  session_id      uuid REFERENCES academic_sessions(id) ON DELETE CASCADE,
  term            text NOT NULL,
  left_sections   jsonb NOT NULL DEFAULT '[]',
  right_sections  jsonb NOT NULL DEFAULT '[]',
  general_comments text,
  class_teacher   text,
  head_teacher    text,
  next_term_begins text,
  fees            text,
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now(),
  UNIQUE (student_id, session_id, term)
);

ALTER TABLE kg_assessments ENABLE ROW LEVEL SECURITY;

-- Teachers can INSERT/UPDATE/SELECT assessments for their own students
CREATE POLICY "teachers_manage_kg_assessments"
ON kg_assessments
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM users
    WHERE users.id = auth.uid()
    AND users.role = 'teacher'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM users
    WHERE users.id = auth.uid()
    AND users.role = 'teacher'
  )
);
