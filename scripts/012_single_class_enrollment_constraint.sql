-- =====================================================
-- Single Class Enrollment Constraint
-- A student can only be enrolled in ONE class at a time (with active status)
-- They must be removed from the current class before being added to another
-- =====================================================

-- Create a function to check if student is already enrolled in another class
CREATE OR REPLACE FUNCTION public.check_single_active_enrollment()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  existing_enrollment RECORD;
BEGIN
  -- Only check for INSERT operations or UPDATE that changes status to 'active'
  IF (TG_OP = 'INSERT' AND NEW.status = 'active') OR 
     (TG_OP = 'UPDATE' AND NEW.status = 'active' AND OLD.status != 'active') THEN
    
    -- Check if student has an existing active enrollment in a DIFFERENT class
    SELECT se.id, c.class_name
    INTO existing_enrollment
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

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS enforce_single_active_enrollment ON public.student_enrollments;

-- Create trigger to enforce single active enrollment
CREATE TRIGGER enforce_single_active_enrollment
  BEFORE INSERT OR UPDATE ON public.student_enrollments
  FOR EACH ROW
  EXECUTE FUNCTION public.check_single_active_enrollment();

-- Also create a partial unique index as a backup constraint
-- This ensures database integrity even if the trigger is bypassed
DROP INDEX IF EXISTS idx_unique_active_enrollment_per_student;
CREATE UNIQUE INDEX idx_unique_active_enrollment_per_student 
ON public.student_enrollments (student_id) 
WHERE status = 'active';
