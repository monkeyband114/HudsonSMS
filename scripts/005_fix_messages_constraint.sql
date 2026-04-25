-- Fix messages table constraint
-- Drop old constraint and add new one with correct column name

ALTER TABLE public.messages DROP CONSTRAINT IF EXISTS messages_recipient_role_check;
ALTER TABLE public.messages DROP CONSTRAINT IF EXISTS messages_recipient_type_check;

-- Add new constraint for recipient_type
ALTER TABLE public.messages ADD CONSTRAINT messages_recipient_type_check 
  CHECK (recipient_type IN ('all', 'teachers', 'students', 'individual'));
