-- =====================================================
-- Teacher Assignments and Student Enrollments
-- =====================================================

-- =====================================================
-- 1. TEACHER CLASS ASSIGNMENTS TABLE
-- Links teachers to classes they teach
-- =====================================================
CREATE TABLE IF NOT EXISTS public.teacher_class_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  is_class_teacher BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(teacher_id, class_id)
);

-- Enable RLS
ALTER TABLE public.teacher_class_assignments ENABLE ROW LEVEL SECURITY;

-- Admin: Full access
CREATE POLICY "admin_full_access_teacher_class_assignments" ON public.teacher_class_assignments
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.users u 
      WHERE u.id = auth.uid() AND u.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u 
      WHERE u.id = auth.uid() AND u.role = 'admin'
    )
  );

-- Teachers can view their own assignments
CREATE POLICY "teachers_view_own_class_assignments" ON public.teacher_class_assignments
  FOR SELECT
  USING (teacher_id = auth.uid());

-- =====================================================
-- 2. TEACHER SUBJECT ASSIGNMENTS TABLE
-- Links teachers to specific subjects they teach
-- =====================================================
CREATE TABLE IF NOT EXISTS public.teacher_subject_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(teacher_id, subject_id, class_id)
);

-- Enable RLS
ALTER TABLE public.teacher_subject_assignments ENABLE ROW LEVEL SECURITY;

-- Admin: Full access
CREATE POLICY "admin_full_access_teacher_subject_assignments" ON public.teacher_subject_assignments
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.users u 
      WHERE u.id = auth.uid() AND u.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u 
      WHERE u.id = auth.uid() AND u.role = 'admin'
    )
  );

-- Teachers can view their own subject assignments
CREATE POLICY "teachers_view_own_subject_assignments" ON public.teacher_subject_assignments
  FOR SELECT
  USING (teacher_id = auth.uid());

-- =====================================================
-- 3. STUDENT ENROLLMENTS TABLE
-- Links students to classes (and optionally specific subjects)
-- =====================================================
CREATE TABLE IF NOT EXISTS public.student_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  academic_session_id UUID REFERENCES public.academic_sessions(id) ON DELETE SET NULL,
  enrolled_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  enrollment_date DATE DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'transferred', 'graduated', 'withdrawn')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(student_id, class_id, academic_session_id)
);

-- Enable RLS
ALTER TABLE public.student_enrollments ENABLE ROW LEVEL SECURITY;

-- Admin: Full access
CREATE POLICY "admin_full_access_student_enrollments" ON public.student_enrollments
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.users u 
      WHERE u.id = auth.uid() AND u.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u 
      WHERE u.id = auth.uid() AND u.role = 'admin'
    )
  );

-- Teachers can view enrollments for their assigned classes
CREATE POLICY "teachers_view_class_enrollments" ON public.student_enrollments
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() 
      AND tca.class_id = student_enrollments.class_id
    )
  );

-- Teachers can insert enrollments for their assigned classes
CREATE POLICY "teachers_insert_class_enrollments" ON public.student_enrollments
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() 
      AND tca.class_id = student_enrollments.class_id
    )
  );

-- Students can view their own enrollments
CREATE POLICY "students_view_own_enrollments" ON public.student_enrollments
  FOR SELECT
  USING (student_id = auth.uid());

-- =====================================================
-- 4. Allow teachers to read classes they're assigned to
-- =====================================================
DROP POLICY IF EXISTS "teachers_view_assigned_classes" ON public.classes;
CREATE POLICY "teachers_view_assigned_classes" ON public.classes
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() 
      AND tca.class_id = classes.id
    )
  );

-- =====================================================
-- 5. Allow teachers to read subjects for their assigned classes
-- =====================================================
DROP POLICY IF EXISTS "teachers_view_assigned_subjects" ON public.subjects;
CREATE POLICY "teachers_view_assigned_subjects" ON public.subjects
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.teacher_subject_assignments tsa
      WHERE tsa.teacher_id = auth.uid() 
      AND tsa.subject_id = subjects.id
    )
    OR
    EXISTS (
      SELECT 1 FROM public.teacher_class_assignments tca
      WHERE tca.teacher_id = auth.uid() 
      AND tca.class_id = subjects.class_id
    )
  );

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_teacher_class_assignments_teacher_id ON public.teacher_class_assignments(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_class_assignments_class_id ON public.teacher_class_assignments(class_id);
CREATE INDEX IF NOT EXISTS idx_teacher_subject_assignments_teacher_id ON public.teacher_subject_assignments(teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_subject_assignments_subject_id ON public.teacher_subject_assignments(subject_id);
CREATE INDEX IF NOT EXISTS idx_teacher_subject_assignments_class_id ON public.teacher_subject_assignments(class_id);
CREATE INDEX IF NOT EXISTS idx_student_enrollments_student_id ON public.student_enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_student_enrollments_class_id ON public.student_enrollments(class_id);
CREATE INDEX IF NOT EXISTS idx_student_enrollments_academic_session_id ON public.student_enrollments(academic_session_id);
CREATE INDEX IF NOT EXISTS idx_student_enrollments_status ON public.student_enrollments(status);

-- =====================================================
-- TRIGGERS FOR AUTO-UPDATING updated_at
-- =====================================================
DROP TRIGGER IF EXISTS update_teacher_class_assignments_updated_at ON public.teacher_class_assignments;
CREATE TRIGGER update_teacher_class_assignments_updated_at
  BEFORE UPDATE ON public.teacher_class_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_teacher_subject_assignments_updated_at ON public.teacher_subject_assignments;
CREATE TRIGGER update_teacher_subject_assignments_updated_at
  BEFORE UPDATE ON public.teacher_subject_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_student_enrollments_updated_at ON public.student_enrollments;
CREATE TRIGGER update_student_enrollments_updated_at
  BEFORE UPDATE ON public.student_enrollments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
