-- Add fee_status column to users table
-- Controls result visibility: students can only see results if fee_status = 'paid'

ALTER TABLE users
ADD COLUMN IF NOT EXISTS fee_status TEXT NOT NULL DEFAULT 'unpaid'
  CHECK (fee_status IN ('unpaid', 'paid'));

-- Comment for documentation
COMMENT ON COLUMN users.fee_status IS 'Controls result visibility. Values: unpaid (default) | paid';
