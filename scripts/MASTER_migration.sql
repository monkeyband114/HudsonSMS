-- =====================================================
-- HUDSON GROUP OF SCHOOLS — MASTER MIGRATION SCRIPT
-- Consolidated from scripts 001–034 + attendance migration
-- Applies all tables, latest RLS policies, triggers, indexes & seed data
-- Also creates the admin superuser: Mikeadawaren@gmail.com
-- =====================================================

-- =====================================================
-- SECTION 0: HELPER FUNCTIONS
-- =====================================================

-- Auto-update updated_at on any table
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- JWT-based role helpers (no recursion risk)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN COALESCE(
    (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin',
    FALSE
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS TEXT AS $$
BEGIN
  RETURN COALESCE(
    auth.jwt() -> 'user_metadata' ->> 'role',
    'student'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- =====================================================
-- SECTION 1: USERS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.users (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid() REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name           TEXT NOT NULL,
  email               TEXT NOT NULL UNIQUE,
  role                TEXT NOT NULL CHECK (role IN ('admin', 'teacher', 'student')),
  phone               TEXT,
  staff_id            TEXT UNIQUE,
  admission_number    TEXT UNIQUE,
  student_id          TEXT UNIQUE,
  account_status      TEXT NOT NULL DEFAULT 'pending' CHECK (account_status IN ('pending', 'active', 'suspended')),
  profile_photo_url   TEXT,
  age                 INTEGER,
  date_of_birth       DATE,
  parent_name         TEXT,
  parent_contact      TEXT,
  address             TEXT,
  gender              TEXT CHECK (gender IS NULL OR gender IN ('male', 'female')),
  profile_completed   BOOLEAN DEFAULT FALSE,
  password_changed    BOOLEAN DEFAULT FALSE,
  password            TEXT,
  fee_status          TEXT NOT NULL DEFAULT 'unpaid' CHECK (fee_status IN ('unpaid', 'paid')),
  created_at          TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at          TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Drop all old policies to replace with final versions
DROP POLICY IF EXISTS "admin_full_access_users"               ON public.users;
DROP POLICY IF EXISTS "users_select_own"                      ON public.users;
DROP POLICY IF EXISTS "users_update_own"                      ON public.users;
DROP POLICY IF EXISTS "users_insert_own"                      ON public.users;
DROP POLICY IF EXISTS "teachers_read_students"                ON public.users;
DROP POLICY IF EXISTS "authenticated_read_users"              ON public.users;
DROP POLICY IF EXISTS "teachers_view_students_for_enrollment" ON public.users;

-- Final RLS policies for users
CREATE POLICY "admin_full_access_users" ON public.users
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "users_select_own" ON public.users
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "users_update_own" ON public.users
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE POLICY "users_insert_own" ON public.users
  FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "teachers_read_students" ON public.users
  FOR SELECT USING (
    public.get_current_user_role() = 'teacher'
    AND role = 'student'
    AND account_status = 'active'
  );

-- Trigger
DROP TRIGGER IF EXISTS update_users_updated_at ON public.users;
CREATE TRIGGER update_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Indexes
CREATE INDEX IF NOT EXISTS idx_users_role           ON public.users(role);
CREATE INDEX IF NOT EXISTS idx_users_account_status ON public.users(account_status);
CREATE INDEX IF NOT EXISTS idx_users_email          ON public.users(email);

-- =====================================================
-- SECTION 2: CLASSES TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.classes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_name  TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_full_access_classes"    ON public.classes;
DROP POLICY IF EXISTS "authenticated_view_classes"   ON public.classes;
DROP POLICY IF EXISTS "teachers_read_classes"        ON public.classes;
DROP POLICY IF EXISTS "teachers_view_assigned_classes" ON public.classes;

CREATE POLICY "admin_full_access_classes" ON public.classes
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "authenticated_view_classes" ON public.classes
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP TRIGGER IF EXISTS update_classes_updated_at ON public.classes;
CREATE TRIGGER update_classes_updated_at
  BEFORE UPDATE ON public.classes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================================
-- SECTION 3: SUBJECTS TABLE (global, no class_id)
-- =====================================================

CREATE TABLE IF NOT EXISTS public.subjects (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_name TEXT NOT NULL UNIQUE,
  subject_code TEXT,
  created_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_full_access_subjects"    ON public.subjects;
DROP POLICY IF EXISTS "authenticated_view_subjects"   ON public.subjects;
DROP POLICY IF EXISTS "teachers_view_subjects"        ON public.subjects;
DROP POLICY IF EXISTS "teachers_read_subjects"        ON public.subjects;
DROP POLICY IF EXISTS "teachers_view_assigned_subjects" ON public.subjects;

CREATE POLICY "admin_full_access_subjects" ON public.subjects
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "authenticated_view_subjects" ON public.subjects
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP TRIGGER IF EXISTS update_subjects_updated_at ON public.subjects;
CREATE TRIGGER update_subjects_updated_at
  BEFORE UPDATE ON public.subjects
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_subjects_subject_name ON public.subjects(subject_name);

-- =====================================================
-- SECTION 4: ACADEMIC SESSIONS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.academic_sessions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_name TEXT NOT NULL,
  term         TEXT NOT NULL CHECK (term IN ('First', 'Second', 'Third')),
  is_active    BOOLEAN DEFAULT FALSE,
  start_date   DATE,
  end_date     DATE,
  created_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(session_name, term)
);

ALTER TABLE public.academic_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_full_access_academic_sessions" ON public.academic_sessions;
DROP POLICY IF EXISTS "authenticated_read_sessions"         ON public.academic_sessions;
DROP POLICY IF EXISTS "anyone_view_academic_sessions"       ON public.academic_sessions;
DROP POLICY IF EXISTS "teachers_view_academic_sessions"     ON public.academic_sessions;

CREATE POLICY "admin_full_access_academic_sessions" ON public.academic_sessions
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "authenticated_read_sessions" ON public.academic_sessions
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP TRIGGER IF EXISTS update_academic_sessions_updated_at ON public.academic_sessions;
CREATE TRIGGER update_academic_sessions_updated_at
  BEFORE UPDATE ON public.academic_sessions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_academic_sessions_is_active ON public.academic_sessions(is_active);

-- =====================================================
-- SECTION 5: FEES TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.fees (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id             UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  academic_session_id  UUID NOT NULL REFERENCES public.academic_sessions(id) ON DELETE CASCADE,
  fee_type             TEXT NOT NULL CHECK (fee_type IN ('tuition','books','uniform','examination','transport','excursion','other')),
  amount               DECIMAL(10, 2) NOT NULL CHECK (amount >= 0),
  description          TEXT,
  created_at           TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at           TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(class_id, academic_session_id, fee_type)
);

ALTER TABLE public.fees ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_full_access_fees"      ON public.fees;
DROP POLICY IF EXISTS "students_view_class_fees"    ON public.fees;

CREATE POLICY "admin_full_access_fees" ON public.fees
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- NOTE: students_view_class_fees is created AFTER student_enrollments table (see Section 11b)

DROP TRIGGER IF EXISTS update_fees_updated_at ON public.fees;
CREATE TRIGGER update_fees_updated_at
  BEFORE UPDATE ON public.fees
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_fees_class_id             ON public.fees(class_id);
CREATE INDEX IF NOT EXISTS idx_fees_academic_session_id  ON public.fees(academic_session_id);

-- =====================================================
-- SECTION 6: NOTICES TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.notices (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title           TEXT NOT NULL,
  content         TEXT NOT NULL,
  published_by    UUID NOT NULL REFERENCES public.users(id) ON DELETE SET NULL,
  target_audience TEXT NOT NULL DEFAULT 'all' CHECK (target_audience IN ('admin','teacher','student','all')),
  is_published    BOOLEAN DEFAULT FALSE,
  published_at    TIMESTAMP WITH TIME ZONE,
  created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_full_access_notices" ON public.notices;
DROP POLICY IF EXISTS "read_published_notices"    ON public.notices;

CREATE POLICY "admin_full_access_notices" ON public.notices
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "read_published_notices" ON public.notices
  FOR SELECT USING (is_published = TRUE);

DROP TRIGGER IF EXISTS update_notices_updated_at ON public.notices;
CREATE TRIGGER update_notices_updated_at
  BEFORE UPDATE ON public.notices
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_notices_published_by  ON public.notices(published_by);
CREATE INDEX IF NOT EXISTS idx_notices_is_published  ON public.notices(is_published);

-- =====================================================
-- SECTION 7: MESSAGES TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.messages (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id      UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  recipient_type TEXT NOT NULL CHECK (recipient_type IN ('all','teachers','students','individual')),
  recipient_id   UUID REFERENCES public.users(id) ON DELETE CASCADE,
  subject        TEXT NOT NULL,
  content        TEXT NOT NULL,
  is_read        BOOLEAN DEFAULT FALSE,
  created_at     TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at     TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_full_access_messages"    ON public.messages;
DROP POLICY IF EXISTS "users_view_own_messages"       ON public.messages;
DROP POLICY IF EXISTS "users_send_messages"           ON public.messages;
DROP POLICY IF EXISTS "teachers_view_sent_messages"   ON public.messages;

CREATE POLICY "admin_full_access_messages" ON public.messages
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "users_view_own_messages" ON public.messages
  FOR SELECT USING (
    sender_id = auth.uid()
    OR recipient_id = auth.uid()
    OR recipient_type = 'all'
    OR recipient_type = public.get_current_user_role()
  );

CREATE POLICY "users_send_messages" ON public.messages
  FOR INSERT WITH CHECK (auth.uid() = sender_id);

DROP TRIGGER IF EXISTS update_messages_updated_at ON public.messages;
CREATE TRIGGER update_messages_updated_at
  BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_messages_sender_id      ON public.messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_recipient_id   ON public.messages(recipient_id);
CREATE INDEX IF NOT EXISTS idx_messages_recipient_type ON public.messages(recipient_type);

-- =====================================================
-- SECTION 8: TEACHER CLASS ASSIGNMENTS
-- =====================================================

CREATE TABLE IF NOT EXISTS public.teacher_class_assignments (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id       UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  class_id         UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  is_class_teacher BOOLEAN DEFAULT FALSE,
  created_at       TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at       TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(teacher_id, class_id)
);

ALTER TABLE public.teacher_class_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_full_access_teacher_class_assignments" ON public.teacher_class_assignments;
DROP POLICY IF EXISTS "teachers_view_own_class_assignments"         ON public.teacher_class_assignments;

CREATE POLICY "admin_full_access_teacher_class_assignments" ON public.teacher_class_assignments
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "teachers_view_own_class_assignments" ON public.teacher_class_assignments
  FOR SELECT USING (teacher_id = auth.uid());

DROP TRIGGER IF EXISTS update_teacher_class_assignments_updated_at ON public.teacher_class_assignments;
CREATE TRIGGER update_teacher_class_assignments_updated_at
  BEFORE UPDATE ON public.teacher_class_assignments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_teacher_class_assignments_teacher_id ON public.teacher_class_assignments(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_class_assignments_class_id   ON public.teacher_class_assignments(class_id);

-- =====================================================
-- SECTION 9: TEACHER SUBJECT ASSIGNMENTS
-- =====================================================

CREATE TABLE IF NOT EXISTS public.teacher_subject_assignments (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  class_id   UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(teacher_id, subject_id, class_id)
);

ALTER TABLE public.teacher_subject_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_full_access_teacher_subject_assignments" ON public.teacher_subject_assignments;
DROP POLICY IF EXISTS "teachers_view_own_subject_assignments"         ON public.teacher_subject_assignments;

CREATE POLICY "admin_full_access_teacher_subject_assignments" ON public.teacher_subject_assignments
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "teachers_view_own_subject_assignments" ON public.teacher_subject_assignments
  FOR SELECT USING (teacher_id = auth.uid());

DROP TRIGGER IF EXISTS update_teacher_subject_assignments_updated_at ON public.teacher_subject_assignments;
CREATE TRIGGER update_teacher_subject_assignments_updated_at
  BEFORE UPDATE ON public.teacher_subject_assignments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_teacher_subject_assignments_teacher_id ON public.teacher_subject_assignments(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_subject_assignments_subject_id ON public.teacher_subject_assignments(subject_id);
CREATE INDEX IF NOT EXISTS idx_teacher_subject_assignments_class_id   ON public.teacher_subject_assignments(class_id);

-- =====================================================
-- SECTION 10: CLASS SUBJECTS (normalized many-to-many)
-- =====================================================

CREATE TABLE IF NOT EXISTS public.class_subjects (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id   UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  teacher_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  added_by   UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(class_id, subject_id, teacher_id)
);

ALTER TABLE public.class_subjects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "class_subjects_select" ON public.class_subjects;
DROP POLICY IF EXISTS "class_subjects_insert" ON public.class_subjects;
DROP POLICY IF EXISTS "class_subjects_delete" ON public.class_subjects;

CREATE POLICY "class_subjects_select" ON public.class_subjects
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.class_id = class_subjects.class_id AND tca.teacher_id = auth.uid()
    )
    OR public.is_admin()
  );

CREATE POLICY "class_subjects_insert" ON public.class_subjects
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.class_id = class_subjects.class_id AND tca.teacher_id = auth.uid()
    )
    OR public.is_admin()
  );

CREATE POLICY "class_subjects_delete" ON public.class_subjects
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.class_id = class_subjects.class_id AND tca.teacher_id = auth.uid()
    )
    OR public.is_admin()
  );

CREATE INDEX IF NOT EXISTS idx_class_subjects_class_id   ON public.class_subjects(class_id);
CREATE INDEX IF NOT EXISTS idx_class_subjects_subject_id ON public.class_subjects(subject_id);
CREATE INDEX IF NOT EXISTS idx_class_subjects_teacher_id ON public.class_subjects(teacher_id);

-- =====================================================
-- SECTION 11: STUDENT ENROLLMENTS
-- =====================================================

CREATE TABLE IF NOT EXISTS public.student_enrollments (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id           UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  class_id             UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  academic_session_id  UUID REFERENCES public.academic_sessions(id) ON DELETE SET NULL,
  enrolled_by          UUID REFERENCES public.users(id) ON DELETE SET NULL,
  enrollment_date      DATE DEFAULT CURRENT_DATE,
  status               TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','transferred','graduated','withdrawn')),
  created_at           TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at           TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(student_id, class_id, academic_session_id)
);

ALTER TABLE public.student_enrollments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_full_access_student_enrollments"   ON public.student_enrollments;
DROP POLICY IF EXISTS "teachers_view_class_enrollments"         ON public.student_enrollments;
DROP POLICY IF EXISTS "teachers_insert_class_enrollments"       ON public.student_enrollments;
DROP POLICY IF EXISTS "teachers_update_class_enrollments"       ON public.student_enrollments;
DROP POLICY IF EXISTS "teachers_delete_class_enrollments"       ON public.student_enrollments;
DROP POLICY IF EXISTS "students_view_own_enrollments"           ON public.student_enrollments;

CREATE POLICY "admin_full_access_student_enrollments" ON public.student_enrollments
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "teachers_view_class_enrollments" ON public.student_enrollments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() AND tca.class_id = student_enrollments.class_id
    )
  );

CREATE POLICY "teachers_insert_class_enrollments" ON public.student_enrollments
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() AND tca.class_id = student_enrollments.class_id
    )
  );

CREATE POLICY "teachers_update_class_enrollments" ON public.student_enrollments
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() AND tca.class_id = student_enrollments.class_id
    )
  );

CREATE POLICY "teachers_delete_class_enrollments" ON public.student_enrollments
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() AND tca.class_id = student_enrollments.class_id
    )
  );

CREATE POLICY "students_view_own_enrollments" ON public.student_enrollments
  FOR SELECT USING (student_id = auth.uid());

-- Single active enrollment constraint
CREATE OR REPLACE FUNCTION public.check_single_active_enrollment()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE existing_enrollment RECORD;
BEGIN
  IF (TG_OP = 'INSERT' AND NEW.status = 'active') OR
     (TG_OP = 'UPDATE' AND NEW.status = 'active' AND OLD.status != 'active') THEN
    SELECT se.id, c.class_name INTO existing_enrollment
    FROM public.student_enrollments se
    JOIN public.classes c ON c.id = se.class_id
    WHERE se.student_id = NEW.student_id
      AND se.status = 'active'
      AND se.class_id != NEW.class_id
    LIMIT 1;
    IF existing_enrollment.id IS NOT NULL THEN
      RAISE EXCEPTION 'Student is already enrolled in %. Please remove them from that class first.', existing_enrollment.class_name;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_single_active_enrollment ON public.student_enrollments;
CREATE TRIGGER enforce_single_active_enrollment
  BEFORE INSERT OR UPDATE ON public.student_enrollments
  FOR EACH ROW EXECUTE FUNCTION public.check_single_active_enrollment();

DROP INDEX IF EXISTS idx_unique_active_enrollment_per_student;
CREATE UNIQUE INDEX idx_unique_active_enrollment_per_student
  ON public.student_enrollments(student_id) WHERE status = 'active';

DROP TRIGGER IF EXISTS update_student_enrollments_updated_at ON public.student_enrollments;
CREATE TRIGGER update_student_enrollments_updated_at
  BEFORE UPDATE ON public.student_enrollments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_student_enrollments_student_id        ON public.student_enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_student_enrollments_class_id          ON public.student_enrollments(class_id);
CREATE INDEX IF NOT EXISTS idx_student_enrollments_academic_session_id ON public.student_enrollments(academic_session_id);
CREATE INDEX IF NOT EXISTS idx_student_enrollments_status            ON public.student_enrollments(status);

-- Section 11b: Now that student_enrollments exists, add the fees read policy for students
DROP POLICY IF EXISTS "students_view_class_fees" ON public.fees;
CREATE POLICY "students_view_class_fees" ON public.fees
  FOR SELECT TO authenticated
  USING (
    class_id IN (
      SELECT class_id FROM public.student_enrollments
      WHERE student_id = auth.uid() AND status = 'active'
    )
  );

-- =====================================================
-- SECTION 12: SESSION-BASED ENROLLMENTS V2
-- =====================================================

CREATE TABLE IF NOT EXISTS public.student_enrollments_v2 (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  class_id   UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES public.academic_sessions(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(student_id, session_id)
);

ALTER TABLE public.student_enrollments_v2 ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_full_access_student_enrollments_v2" ON public.student_enrollments_v2;
DROP POLICY IF EXISTS "teachers_view_enrollments_v2"             ON public.student_enrollments_v2;
DROP POLICY IF EXISTS "teachers_insert_enrollments_v2"           ON public.student_enrollments_v2;
DROP POLICY IF EXISTS "teachers_update_enrollments_v2"           ON public.student_enrollments_v2;
DROP POLICY IF EXISTS "teachers_delete_enrollments_v2"           ON public.student_enrollments_v2;
DROP POLICY IF EXISTS "students_view_own_enrollments_v2"         ON public.student_enrollments_v2;

CREATE POLICY "admin_full_access_student_enrollments_v2" ON public.student_enrollments_v2
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "teachers_view_enrollments_v2" ON public.student_enrollments_v2
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() AND tca.class_id = student_enrollments_v2.class_id
    )
  );

CREATE POLICY "teachers_insert_enrollments_v2" ON public.student_enrollments_v2
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() AND tca.class_id = student_enrollments_v2.class_id
    )
  );

CREATE POLICY "teachers_update_enrollments_v2" ON public.student_enrollments_v2
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() AND tca.class_id = student_enrollments_v2.class_id
    )
  );

CREATE POLICY "teachers_delete_enrollments_v2" ON public.student_enrollments_v2
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() AND tca.class_id = student_enrollments_v2.class_id
    )
  );

CREATE POLICY "students_view_own_enrollments_v2" ON public.student_enrollments_v2
  FOR SELECT USING (student_id = auth.uid());

CREATE INDEX IF NOT EXISTS idx_student_enrollments_v2_student_id     ON public.student_enrollments_v2(student_id);
CREATE INDEX IF NOT EXISTS idx_student_enrollments_v2_class_id       ON public.student_enrollments_v2(class_id);
CREATE INDEX IF NOT EXISTS idx_student_enrollments_v2_session_id     ON public.student_enrollments_v2(session_id);
CREATE INDEX IF NOT EXISTS idx_student_enrollments_v2_student_session ON public.student_enrollments_v2(student_id, session_id);

-- =====================================================
-- SECTION 13: STUDENT SUBJECT ENROLLMENTS
-- =====================================================

CREATE TABLE IF NOT EXISTS public.student_subject_enrollments (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id           UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  subject_id           UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  class_id             UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  academic_session_id  UUID REFERENCES public.academic_sessions(id) ON DELETE SET NULL,
  enrolled_by          UUID REFERENCES public.users(id) ON DELETE SET NULL,
  enrollment_date      DATE DEFAULT CURRENT_DATE,
  status               TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','dropped','completed','withdrawn')),
  created_at           TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at           TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(student_id, subject_id, class_id, academic_session_id)
);

ALTER TABLE public.student_subject_enrollments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_full_access_student_subject_enrollments" ON public.student_subject_enrollments;
DROP POLICY IF EXISTS "admin_full_access_subject_enrollments"         ON public.student_subject_enrollments;
DROP POLICY IF EXISTS "teachers_view_subject_enrollments"             ON public.student_subject_enrollments;
DROP POLICY IF EXISTS "teachers_insert_subject_enrollments"           ON public.student_subject_enrollments;
DROP POLICY IF EXISTS "teachers_update_subject_enrollments"           ON public.student_subject_enrollments;
DROP POLICY IF EXISTS "students_view_own_subject_enrollments"         ON public.student_subject_enrollments;

CREATE POLICY "admin_full_access_student_subject_enrollments" ON public.student_subject_enrollments
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "teachers_view_subject_enrollments" ON public.student_subject_enrollments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments tsa
      WHERE tsa.teacher_id = auth.uid()
        AND tsa.subject_id = student_subject_enrollments.subject_id
        AND tsa.class_id = student_subject_enrollments.class_id
    )
  );

CREATE POLICY "teachers_insert_subject_enrollments" ON public.student_subject_enrollments
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments tsa
      WHERE tsa.teacher_id = auth.uid()
        AND tsa.subject_id = student_subject_enrollments.subject_id
        AND tsa.class_id = student_subject_enrollments.class_id
    )
  );

CREATE POLICY "teachers_update_subject_enrollments" ON public.student_subject_enrollments
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments tsa
      WHERE tsa.teacher_id = auth.uid()
        AND tsa.subject_id = student_subject_enrollments.subject_id
        AND tsa.class_id = student_subject_enrollments.class_id
    )
  );

CREATE POLICY "students_view_own_subject_enrollments" ON public.student_subject_enrollments
  FOR SELECT USING (student_id = auth.uid());

DROP TRIGGER IF EXISTS update_student_subject_enrollments_updated_at ON public.student_subject_enrollments;
CREATE TRIGGER update_student_subject_enrollments_updated_at
  BEFORE UPDATE ON public.student_subject_enrollments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_student_id ON public.student_subject_enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_subject_id ON public.student_subject_enrollments(subject_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_class_id   ON public.student_subject_enrollments(class_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_session_id ON public.student_subject_enrollments(academic_session_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollments_status     ON public.student_subject_enrollments(status);

-- =====================================================
-- SECTION 14: ATTENDANCE TABLE (with morning/afternoon)
-- =====================================================

CREATE TABLE IF NOT EXISTS public.attendance (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id       UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  class_id         UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  session_id       UUID NOT NULL REFERENCES public.academic_sessions(id) ON DELETE CASCADE,
  date             DATE NOT NULL,
  status           TEXT CHECK (status IS NULL OR status IN ('present','absent','late','excused')),
  morning_status   TEXT CHECK (morning_status IS NULL OR morning_status IN ('present','absent')),
  afternoon_status TEXT CHECK (afternoon_status IS NULL OR afternoon_status IN ('present','absent')),
  remarks          TEXT,
  marked_by        UUID NOT NULL REFERENCES public.users(id) ON DELETE SET NULL,
  created_at       TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at       TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(student_id, class_id, date, session_id)
);

ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_full_access_attendance"       ON public.attendance;
DROP POLICY IF EXISTS "teachers_view_class_attendance"     ON public.attendance;
DROP POLICY IF EXISTS "teachers_insert_class_attendance"   ON public.attendance;
DROP POLICY IF EXISTS "teachers_update_class_attendance"   ON public.attendance;
DROP POLICY IF EXISTS "students_view_own_attendance"       ON public.attendance;

CREATE POLICY "admin_full_access_attendance" ON public.attendance
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "teachers_view_class_attendance" ON public.attendance
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() AND tca.class_id = attendance.class_id
    )
  );

CREATE POLICY "teachers_insert_class_attendance" ON public.attendance
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() AND tca.class_id = attendance.class_id
    )
    AND marked_by = auth.uid()
  );

CREATE POLICY "teachers_update_class_attendance" ON public.attendance
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() AND tca.class_id = attendance.class_id
    )
    AND marked_by = auth.uid()
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() AND tca.class_id = attendance.class_id
    )
    AND marked_by = auth.uid()
  );

CREATE POLICY "students_view_own_attendance" ON public.attendance
  FOR SELECT USING (student_id = auth.uid());

DROP TRIGGER IF EXISTS update_attendance_updated_at ON public.attendance;
CREATE TRIGGER update_attendance_updated_at
  BEFORE UPDATE ON public.attendance
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_attendance_student_id  ON public.attendance(student_id);
CREATE INDEX IF NOT EXISTS idx_attendance_class_id    ON public.attendance(class_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date        ON public.attendance(date);
CREATE INDEX IF NOT EXISTS idx_attendance_status      ON public.attendance(status);
CREATE INDEX IF NOT EXISTS idx_attendance_marked_by   ON public.attendance(marked_by);
CREATE INDEX IF NOT EXISTS idx_attendance_date_class  ON public.attendance(date, class_id);
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON public.attendance(student_id, date);

-- =====================================================
-- SECTION 15: STUDENT SCORES TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.student_scores (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id           UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  subject_id           UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  class_id             UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  academic_session_id  UUID NOT NULL REFERENCES public.academic_sessions(id) ON DELETE CASCADE,
  term                 TEXT NOT NULL CHECK (term IN ('First','Second','Third')),
  -- Bounds cover both mark schemes: standard classes 20/20/60,
  -- Basic 7-9 and Unbasic 2 15/15/70. Per-class maxima are enforced
  -- in the UI (lib/gradingScheme.ts).
  ca1                  DECIMAL(4,1) CHECK (ca1 >= 0 AND ca1 <= 20),
  ca2                  DECIMAL(4,1) CHECK (ca2 >= 0 AND ca2 <= 20),
  exam                 DECIMAL(4,1) CHECK (exam >= 0 AND exam <= 70),
  entered_by           UUID REFERENCES public.users(id) ON DELETE SET NULL,
  is_finalized         BOOLEAN DEFAULT FALSE,
  is_approved          BOOLEAN DEFAULT FALSE,
  head_teacher_remark  TEXT,
  created_at           TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at           TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(student_id, subject_id, class_id, academic_session_id, term)
);

ALTER TABLE public.student_scores ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_full_access_student_scores"  ON public.student_scores;
DROP POLICY IF EXISTS "teachers_view_student_scores"      ON public.student_scores;
DROP POLICY IF EXISTS "teachers_insert_student_scores"    ON public.student_scores;
DROP POLICY IF EXISTS "teachers_update_student_scores"    ON public.student_scores;
DROP POLICY IF EXISTS "students_view_own_scores"          ON public.student_scores;

CREATE POLICY "admin_full_access_student_scores" ON public.student_scores
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Teachers access via class_subjects (latest approach)
CREATE POLICY "teachers_view_student_scores" ON public.student_scores
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.class_subjects cs
      WHERE cs.teacher_id = auth.uid()
        AND cs.subject_id = student_scores.subject_id
        AND cs.class_id = student_scores.class_id
    )
  );

CREATE POLICY "teachers_insert_student_scores" ON public.student_scores
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.class_subjects cs
      WHERE cs.teacher_id = auth.uid()
        AND cs.subject_id = student_scores.subject_id
        AND cs.class_id = student_scores.class_id
    )
  );

CREATE POLICY "teachers_update_student_scores" ON public.student_scores
  FOR UPDATE USING (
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

CREATE POLICY "students_view_own_scores" ON public.student_scores
  FOR SELECT USING (student_id = auth.uid());

DROP TRIGGER IF EXISTS update_student_scores_updated_at ON public.student_scores;
CREATE TRIGGER update_student_scores_updated_at
  BEFORE UPDATE ON public.student_scores
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_student_scores_student_id  ON public.student_scores(student_id);
CREATE INDEX IF NOT EXISTS idx_student_scores_subject_id  ON public.student_scores(subject_id);
CREATE INDEX IF NOT EXISTS idx_student_scores_class_id    ON public.student_scores(class_id);
CREATE INDEX IF NOT EXISTS idx_student_scores_session_id  ON public.student_scores(academic_session_id);
CREATE INDEX IF NOT EXISTS idx_student_scores_term        ON public.student_scores(term);
CREATE INDEX IF NOT EXISTS idx_student_scores_is_finalized ON public.student_scores(is_finalized);

-- =====================================================
-- SECTION 16: ASSIGNMENTS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.assignments (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title                TEXT NOT NULL,
  description          TEXT,
  subject_id           UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  class_id             UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  teacher_id           UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  academic_session_id  UUID NOT NULL REFERENCES public.academic_sessions(id) ON DELETE CASCADE,
  attachment_url       TEXT,
  attachment_name      TEXT,
  attachment_type      TEXT,
  due_date             TIMESTAMP WITH TIME ZONE NOT NULL,
  max_score            INTEGER DEFAULT 100,
  status               TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed','draft')),
  created_at           TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at           TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_full_access_assignments"   ON public.assignments;
DROP POLICY IF EXISTS "teachers_view_own_assignments"   ON public.assignments;
DROP POLICY IF EXISTS "teachers_create_assignments"     ON public.assignments;
DROP POLICY IF EXISTS "teachers_update_own_assignments" ON public.assignments;
DROP POLICY IF EXISTS "teachers_delete_own_assignments" ON public.assignments;
DROP POLICY IF EXISTS "students_view_assignments"       ON public.assignments;

CREATE POLICY "admin_full_access_assignments" ON public.assignments
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Teachers view their own + class teacher sees all in their class
CREATE POLICY "teachers_view_own_assignments" ON public.assignments
  FOR SELECT USING (
    teacher_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid()
        AND tca.class_id = assignments.class_id
        AND tca.is_class_teacher = true
    )
  );

-- Teachers create assignments (subject teacher OR class teacher OR any assignment to class)
CREATE POLICY "teachers_create_assignments" ON public.assignments
  FOR INSERT WITH CHECK (
    teacher_id = auth.uid()
    AND (
      EXISTS (
        SELECT 1 FROM public.teacher_subject_assignments tsa
        WHERE tsa.teacher_id = auth.uid()
          AND tsa.subject_id = assignments.subject_id
          AND tsa.class_id = assignments.class_id
      )
      OR EXISTS (
        SELECT 1 FROM public.teacher_class_assignments tca
        WHERE tca.teacher_id = auth.uid()
          AND tca.class_id = assignments.class_id
      )
    )
  );

CREATE POLICY "teachers_update_own_assignments" ON public.assignments
  FOR UPDATE USING (teacher_id = auth.uid()) WITH CHECK (teacher_id = auth.uid());

CREATE POLICY "teachers_delete_own_assignments" ON public.assignments
  FOR DELETE USING (teacher_id = auth.uid());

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

DROP TRIGGER IF EXISTS update_assignments_updated_at ON public.assignments;
CREATE TRIGGER update_assignments_updated_at
  BEFORE UPDATE ON public.assignments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_assignments_teacher_id          ON public.assignments(teacher_id);
CREATE INDEX IF NOT EXISTS idx_assignments_subject_id          ON public.assignments(subject_id);
CREATE INDEX IF NOT EXISTS idx_assignments_class_id            ON public.assignments(class_id);
CREATE INDEX IF NOT EXISTS idx_assignments_academic_session_id ON public.assignments(academic_session_id);
CREATE INDEX IF NOT EXISTS idx_assignments_status              ON public.assignments(status);
CREATE INDEX IF NOT EXISTS idx_assignments_due_date            ON public.assignments(due_date);

-- =====================================================
-- SECTION 17: ASSIGNMENT SUBMISSIONS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.assignment_submissions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id   UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  student_id      UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  submission_text TEXT,
  attachment_url  TEXT,
  attachment_name TEXT,
  attachment_type TEXT,
  submitted_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  score           INTEGER,
  graded_at       TIMESTAMP WITH TIME ZONE,
  graded_by       UUID REFERENCES public.users(id) ON DELETE SET NULL,
  feedback        TEXT,
  status          TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','graded','returned')),
  created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(assignment_id, student_id)
);

ALTER TABLE public.assignment_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_full_access_submissions"       ON public.assignment_submissions;
DROP POLICY IF EXISTS "teachers_view_submissions"           ON public.assignment_submissions;
DROP POLICY IF EXISTS "teachers_update_submissions"         ON public.assignment_submissions;
DROP POLICY IF EXISTS "students_view_own_submissions"       ON public.assignment_submissions;
DROP POLICY IF EXISTS "students_create_submissions"         ON public.assignment_submissions;
DROP POLICY IF EXISTS "students_update_own_submissions"     ON public.assignment_submissions;

CREATE POLICY "admin_full_access_submissions" ON public.assignment_submissions
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "teachers_view_submissions" ON public.assignment_submissions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.assignments a
      WHERE a.id = assignment_submissions.assignment_id AND a.teacher_id = auth.uid()
    )
  );

CREATE POLICY "teachers_update_submissions" ON public.assignment_submissions
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.assignments a
      WHERE a.id = assignment_submissions.assignment_id AND a.teacher_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.assignments a
      WHERE a.id = assignment_submissions.assignment_id AND a.teacher_id = auth.uid()
    )
  );

CREATE POLICY "students_view_own_submissions" ON public.assignment_submissions
  FOR SELECT USING (student_id = auth.uid());

CREATE POLICY "students_create_submissions" ON public.assignment_submissions
  FOR INSERT WITH CHECK (
    student_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.assignments a
      WHERE a.id = assignment_id AND a.status = 'active'
    )
  );

CREATE POLICY "students_update_own_submissions" ON public.assignment_submissions
  FOR UPDATE USING (student_id = auth.uid() AND status = 'submitted')
  WITH CHECK (student_id = auth.uid() AND status = 'submitted');

DROP TRIGGER IF EXISTS update_submissions_updated_at ON public.assignment_submissions;
CREATE TRIGGER update_submissions_updated_at
  BEFORE UPDATE ON public.assignment_submissions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_submissions_assignment_id ON public.assignment_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_submissions_student_id    ON public.assignment_submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_submissions_status        ON public.assignment_submissions(status);

-- =====================================================
-- SECTION 18: KG ASSESSMENTS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.kg_assessments (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id       UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  class_id         UUID REFERENCES public.classes(id) ON DELETE SET NULL,
  session_id       UUID REFERENCES public.academic_sessions(id) ON DELETE CASCADE,
  term             TEXT NOT NULL,
  left_sections    JSONB NOT NULL DEFAULT '[]',
  right_sections   JSONB NOT NULL DEFAULT '[]',
  general_comments TEXT,
  class_teacher    TEXT,
  head_teacher     TEXT,
  next_term_begins TEXT,
  fees             TEXT,
  created_at       TIMESTAMPTZ DEFAULT now(),
  updated_at       TIMESTAMPTZ DEFAULT now(),
  UNIQUE(student_id, session_id, term)
);

ALTER TABLE public.kg_assessments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "teachers_manage_kg_assessments" ON public.kg_assessments;
DROP POLICY IF EXISTS "admin_full_access_kg_assessments" ON public.kg_assessments;
DROP POLICY IF EXISTS "students_view_own_kg_assessments" ON public.kg_assessments;

CREATE POLICY "admin_full_access_kg_assessments" ON public.kg_assessments
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "teachers_manage_kg_assessments" ON public.kg_assessments
  FOR ALL USING (public.get_current_user_role() = 'teacher')
  WITH CHECK (public.get_current_user_role() = 'teacher');

CREATE POLICY "students_view_own_kg_assessments" ON public.kg_assessments
  FOR SELECT USING (student_id = auth.uid());

-- =====================================================
-- SECTION 19: PRIMARY REPORT CARDS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.primary_report_cards (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id           UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  class_id             UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  academic_session_id  UUID NOT NULL REFERENCES public.academic_sessions(id) ON DELETE CASCADE,
  term                 TEXT NOT NULL,
  attendance_present   INTEGER,
  attendance_total     INTEGER,
  next_term_begins     TEXT,
  fees                 TEXT,
  trait_ratings        JSONB DEFAULT '{}'::JSONB,
  class_traits         JSONB DEFAULT '[]'::JSONB,
  class_teacher_remark TEXT,
  head_teacher_remark  TEXT,
  signature_url        TEXT,
  status               TEXT NOT NULL DEFAULT 'draft',
  is_approved          BOOLEAN DEFAULT FALSE,
  snapshot             JSONB,
  created_at           TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at           TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(student_id, class_id, academic_session_id, term)
);

ALTER TABLE public.primary_report_cards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "teachers_manage_report_cards"      ON public.primary_report_cards;
DROP POLICY IF EXISTS "admin_full_access_report_cards"    ON public.primary_report_cards;
DROP POLICY IF EXISTS "students_view_own_report_cards"    ON public.primary_report_cards;

CREATE POLICY "admin_full_access_report_cards" ON public.primary_report_cards
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "teachers_manage_report_cards" ON public.primary_report_cards
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid()
        AND tca.class_id = primary_report_cards.class_id
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid()
        AND tca.class_id = primary_report_cards.class_id
    )
  );

CREATE POLICY "students_view_own_report_cards" ON public.primary_report_cards
  FOR SELECT TO authenticated
  USING (student_id = auth.uid());

-- =====================================================
-- SECTION 20: PASSWORD RESET REQUESTS TABLE
-- =====================================================

CREATE TABLE IF NOT EXISTS public.password_reset_requests (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id   TEXT NOT NULL,
  user_id      UUID REFERENCES public.users(id) ON DELETE CASCADE,
  status       TEXT NOT NULL DEFAULT 'pending',
  requested_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE,
  completed_by UUID REFERENCES public.users(id)
);

ALTER TABLE public.password_reset_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_full_access_password_reset_requests" ON public.password_reset_requests;
DROP POLICY IF EXISTS "students_insert_own_reset_request"         ON public.password_reset_requests;

CREATE POLICY "admin_full_access_password_reset_requests" ON public.password_reset_requests
  FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "students_insert_own_reset_request" ON public.password_reset_requests
  FOR INSERT WITH CHECK (true);

-- =====================================================
-- SECTION 21: AUTO-CONFIRM EMAIL TRIGGER
-- =====================================================

CREATE OR REPLACE FUNCTION public.auto_confirm_user()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.email_confirmed_at IS NULL THEN
    NEW.email_confirmed_at := NOW();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS auto_confirm_user_trigger ON auth.users;
CREATE TRIGGER auto_confirm_user_trigger
  BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.auto_confirm_user();

-- =====================================================
-- SECTION 22: AUTO-CREATE USER PROFILE ON SIGNUP TRIGGER
-- =====================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.users (id, full_name, email, role, phone, staff_id, admission_number, account_status)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'role', 'student'),
    NEW.raw_user_meta_data ->> 'phone',
    NEW.raw_user_meta_data ->> 'staff_id',
    NEW.raw_user_meta_data ->> 'admission_number',
    'pending'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_admin ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_created        ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =====================================================
-- SECTION 23: SEED DATA — CLASSES
-- =====================================================

INSERT INTO public.classes (class_name, description) VALUES
  ('Nursery 1', 'First year of nursery education for ages 2-3'),
  ('Nursery 2', 'Second year of nursery education for ages 3-4'),
  ('Nursery 3', 'Third year of nursery education for ages 4-5'),
  ('Primary 1', 'First year of primary education'),
  ('Primary 2', 'Second year of primary education'),
  ('Primary 3', 'Third year of primary education'),
  ('Primary 4', 'Fourth year of primary education'),
  ('Primary 5', 'Fifth year of primary education'),
  ('Primary 6', 'Sixth year of primary education')
ON CONFLICT (class_name) DO NOTHING;

-- =====================================================
-- SECTION 24: SEED DATA — SUBJECTS
-- =====================================================

INSERT INTO public.subjects (subject_name, subject_code) VALUES
  ('English Language',              'ENG'),
  ('Mathematics',                   'MTH'),
  ('Basic Science',                 'BSC'),
  ('Social Studies',                'SST'),
  ('Christian Religious Studies',   'CRS'),
  ('Islamic Religious Studies',     'IRS'),
  ('Civic Education',               'CVE'),
  ('Physical and Health Education', 'PHE'),
  ('Agricultural Science',          'AGR'),
  ('Home Economics',                'HEC'),
  ('Creative Arts',                 'CRA'),
  ('Music',                         'MUS'),
  ('Computer Studies',              'ICT'),
  ('French',                        'FRE'),
  ('Yoruba',                        'YOR'),
  ('Igbo',                          'IGB'),
  ('Hausa',                         'HAU'),
  ('Handwriting',                   'HWR'),
  ('Quantitative Reasoning',        'QTR'),
  ('Verbal Reasoning',              'VBR'),
  ('Phonics',                       'PHO'),
  ('Numeracy',                      'NUM'),
  ('Literacy',                      'LIT'),
  ('Rhymes and Songs',              'RHS'),
  ('Colouring and Drawing',         'CLD')
ON CONFLICT (subject_name) DO NOTHING;

-- =====================================================
-- SECTION 25: ADMIN SUPERUSER CREATION
-- Email: Mikeadawaren@gmail.com
-- Password: HudsonAdmin@2024
-- =====================================================

DO $$
DECLARE
  new_user_id UUID;
  existing_user_id UUID;
BEGIN
  -- Check if user already exists
  SELECT id INTO existing_user_id
  FROM auth.users
  WHERE email = 'Mikeadawaren@gmail.com'
  LIMIT 1;

  IF existing_user_id IS NOT NULL THEN
    -- User already exists: update their metadata and password
    UPDATE auth.users SET
      encrypted_password  = crypt('HudsonAdmin@2024', gen_salt('bf')),
      email_confirmed_at  = NOW(),
      raw_user_meta_data  = jsonb_build_object('role', 'admin', 'full_name', 'Mike Adawaren'),
      raw_app_meta_data   = jsonb_build_object('role', 'admin'),
      updated_at          = NOW()
    WHERE id = existing_user_id;

    new_user_id := existing_user_id;
  ELSE
    -- Create the user fresh
    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_user_meta_data,
      raw_app_meta_data,
      role,
      aud,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    )
    VALUES (
      gen_random_uuid(),
      '00000000-0000-0000-0000-000000000000',
      'Mikeadawaren@gmail.com',
      crypt('HudsonAdmin@2024', gen_salt('bf')),
      NOW(),
      jsonb_build_object('role', 'admin', 'full_name', 'Mike Adawaren'),
      jsonb_build_object('role', 'admin'),
      'authenticated',
      'authenticated',
      NOW(),
      NOW(),
      '',
      '',
      '',
      ''
    )
    RETURNING id INTO new_user_id;
  END IF;

  -- Upsert the public.users profile
  IF new_user_id IS NOT NULL THEN
    INSERT INTO public.users (id, full_name, email, role, account_status)
    VALUES (new_user_id, 'Mike Adawaren', 'Mikeadawaren@gmail.com', 'admin', 'active')
    ON CONFLICT (id) DO UPDATE SET
      role           = 'admin',
      account_status = 'active',
      full_name      = 'Mike Adawaren';
  END IF;
END $$;

-- =====================================================
-- END OF MASTER MIGRATION
-- =====================================================
