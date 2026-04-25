-- Primary report cards table
-- Stores one row per student per class per academic session/term
-- Includes: attendance, behavior traits, auto remarks, signature url, status, head teacher comment

CREATE TABLE IF NOT EXISTS primary_report_cards (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id           uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_id             uuid NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  academic_session_id  uuid NOT NULL REFERENCES academic_sessions(id) ON DELETE CASCADE,
  term                 text NOT NULL,

  -- Attendance fields (filled by teacher)
  attendance_present   integer,
  attendance_total     integer,
  next_term_begins     text,
  fees                 text,

  -- Behavior trait ratings (stored as JSONB: { traitName: 1-5 })
  trait_ratings        jsonb DEFAULT '{}'::jsonb,

  -- Class-level behavior traits config (teacher sets once for the class; stored per report for snapshot)
  class_traits         jsonb DEFAULT '[]'::jsonb,

  -- Auto-generated remarks
  class_teacher_remark text,
  head_teacher_remark  text,

  -- Teacher signature (URL uploaded once, shared across class reports)
  teacher_signature_url text,

  -- Status lifecycle: draft → pending_review → approved
  status               text NOT NULL DEFAULT 'draft',

  -- Final snapshot (locked JSON when marked complete)
  snapshot             jsonb,

  created_at           timestamp with time zone DEFAULT now(),
  updated_at           timestamp with time zone DEFAULT now(),

  UNIQUE (student_id, class_id, academic_session_id, term)
);

-- RLS
ALTER TABLE primary_report_cards ENABLE ROW LEVEL SECURITY;

-- Teachers can insert/update/select for their assigned classes
CREATE POLICY teachers_manage_report_cards ON primary_report_cards
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid()
        AND tca.class_id = primary_report_cards.class_id
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid()
        AND tca.class_id = primary_report_cards.class_id
    )
  );

-- Admins have full access
CREATE POLICY admin_full_access_report_cards ON primary_report_cards
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'
    )
  );

-- Students can view their own report cards
CREATE POLICY students_view_own_report_cards ON primary_report_cards
  FOR SELECT TO authenticated
  USING (student_id = auth.uid());
