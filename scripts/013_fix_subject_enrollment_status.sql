-- Fix student_subject_enrollments status check constraint to include 'withdrawn'
-- This allows teachers to remove students from subjects by setting status to 'withdrawn'

-- Drop the existing check constraint
ALTER TABLE public.student_subject_enrollments 
DROP CONSTRAINT IF EXISTS student_subject_enrollments_status_check;

-- Add the updated check constraint with 'withdrawn' included
ALTER TABLE public.student_subject_enrollments 
ADD CONSTRAINT student_subject_enrollments_status_check 
CHECK (status IN ('active', 'dropped', 'completed', 'withdrawn'));
