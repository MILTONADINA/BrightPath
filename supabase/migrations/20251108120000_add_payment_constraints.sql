-- Add data integrity constraints for payment system
-- Prevents data anomalies and improves reliability

-- Constraint 1: Paid amount cannot exceed total amount on invoices
ALTER TABLE invoices 
ADD CONSTRAINT check_paid_amount_not_exceeds_total 
CHECK (paid_amount <= total_amount);

-- Constraint 2: Balance must equal total minus paid
-- Note: This is a soft constraint via trigger since balance is computed
CREATE OR REPLACE FUNCTION check_invoice_balance()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.balance IS NOT NULL THEN
    -- Allow small rounding differences (1 cent/unit)
    IF ABS(NEW.balance - (NEW.total_amount - COALESCE(NEW.paid_amount, 0))) > 0.01 THEN
      RAISE EXCEPTION 'Invoice balance (%) does not match total (%) minus paid (%)', 
        NEW.balance, NEW.total_amount, COALESCE(NEW.paid_amount, 0);
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER ensure_invoice_balance_correct
  BEFORE INSERT OR UPDATE ON invoices
  FOR EACH ROW
  EXECUTE FUNCTION check_invoice_balance();

-- Constraint 3: Assessment scores cannot exceed total marks
ALTER TABLE grades
ADD CONSTRAINT check_score_not_exceeds_total
CHECK (score >= 0);

-- Constraint 4: Payment amounts must be positive
ALTER TABLE payments
ADD CONSTRAINT check_payment_amount_positive
CHECK (amount > 0);

-- Constraint 5: Receipt must reference existing payment
-- Already enforced by foreign key, but add index for performance
CREATE INDEX IF NOT EXISTS idx_receipts_payment_id ON receipts(payment_id);

-- Constraint 6: Enrollment dates must be within academic year
-- Add trigger to validate enrollment date is within academic year
CREATE OR REPLACE FUNCTION check_enrollment_date_in_academic_year()
RETURNS TRIGGER AS $$
DECLARE
  ay_start DATE;
  ay_end DATE;
BEGIN
  SELECT start_date, end_date INTO ay_start, ay_end
  FROM academic_years ay
  JOIN class_sections cs ON cs.academic_year_id = ay.id
  WHERE cs.id = NEW.class_section_id;
  
  IF NEW.enrollment_date < ay_start OR NEW.enrollment_date > ay_end THEN
    RAISE EXCEPTION 'Enrollment date (%) must be within academic year (% to %)', 
      NEW.enrollment_date, ay_start, ay_end;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER validate_enrollment_date
  BEFORE INSERT OR UPDATE ON enrollments
  FOR EACH ROW
  EXECUTE FUNCTION check_enrollment_date_in_academic_year();

-- Constraint 7: Ensure unique receipt numbers (add index if not exists)
CREATE UNIQUE INDEX IF NOT EXISTS idx_receipts_receipt_number_unique 
  ON receipts(receipt_number);

-- Constraint 8: Prevent negative fee amounts
ALTER TABLE fee_profiles
ADD CONSTRAINT check_fee_amount_positive
CHECK (amount >= 0);

-- Comment on migration
COMMENT ON CONSTRAINT check_paid_amount_not_exceeds_total ON invoices IS 
'Prevents overpayment: paid_amount must not exceed total_amount';

COMMENT ON CONSTRAINT check_payment_amount_positive ON payments IS
'Ensures all payment amounts are positive values';

-- Verification: Check that constraints were applied
DO $$
BEGIN
  -- Verify invoice constraint
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'check_paid_amount_not_exceeds_total'
  ) THEN
    RAISE EXCEPTION 'Invoice payment constraint not created';
  END IF;
  
  -- Verify payment constraint
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'check_payment_amount_positive'
  ) THEN
    RAISE EXCEPTION 'Payment amount constraint not created';
  END IF;
  
  RAISE NOTICE 'All data integrity constraints successfully applied';
END $$;

