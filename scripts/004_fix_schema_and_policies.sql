-- =====================================================
-- Fix Schema and Policies
-- =====================================================

-- Fix messages table columns to match application code
ALTER TABLE public.messages 
  RENAME COLUMN recipient_role TO recipient_type;

ALTER TABLE public.messages 
  RENAME COLUMN message_body TO content;

-- Add policy to allow users to insert themselves (for initial profile creation)
DROP POLICY IF EXISTS "users_insert_own" ON public.users;
CREATE POLICY "users_insert_own" ON public.users
  FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Allow any authenticated user to read the users table for messaging
DROP POLICY IF EXISTS "authenticated_read_users" ON public.users;
CREATE POLICY "authenticated_read_users" ON public.users
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- Fix messages policy to use correct column name
DROP POLICY IF EXISTS "users_view_own_messages" ON public.messages;
CREATE POLICY "users_view_own_messages" ON public.messages
  FOR SELECT
  USING (
    sender_id = auth.uid() 
    OR recipient_id = auth.uid()
    OR recipient_type = 'all'
    OR recipient_type = (
      SELECT role FROM public.users WHERE id = auth.uid()
    )
  );

-- Allow authenticated users to insert messages
DROP POLICY IF EXISTS "users_send_messages" ON public.messages;
CREATE POLICY "users_send_messages" ON public.messages
  FOR INSERT
  WITH CHECK (auth.uid() = sender_id);

-- Fix indexes for renamed column
DROP INDEX IF EXISTS idx_messages_recipient_role;
CREATE INDEX IF NOT EXISTS idx_messages_recipient_type ON public.messages(recipient_type);
