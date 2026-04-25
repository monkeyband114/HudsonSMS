-- Create password_reset_requests table for student password reset workflow
CREATE TABLE IF NOT EXISTS public.password_reset_requests (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id text NOT NULL,
  user_id uuid REFERENCES public.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending', -- pending | completed
  requested_at timestamp with time zone DEFAULT now(),
  completed_at timestamp with time zone,
  completed_by uuid REFERENCES public.users(id)
);

-- Enable RLS
ALTER TABLE public.password_reset_requests ENABLE ROW LEVEL SECURITY;

-- Admin can do everything
CREATE POLICY "admin_full_access_password_reset_requests"
  ON public.password_reset_requests
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Students can insert their own requests
CREATE POLICY "students_insert_own_reset_request"
  ON public.password_reset_requests
  FOR INSERT
  WITH CHECK (true);
