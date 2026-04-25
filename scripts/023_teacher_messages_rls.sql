-- Allow teachers to view messages they sent
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'messages' AND policyname = 'teachers_view_sent_messages'
  ) THEN
    CREATE POLICY teachers_view_sent_messages ON messages
      FOR SELECT
      USING (auth.uid() = sender_id);
  END IF;
END $$;
