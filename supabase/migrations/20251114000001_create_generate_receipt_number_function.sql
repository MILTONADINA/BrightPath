-- Function to generate a unique, sequential, and tenant-aware receipt number
CREATE OR REPLACE FUNCTION generate_receipt_number(p_tenant_id UUID)
RETURNS TEXT AS $$
DECLARE
  next_val BIGINT;
  year_prefix TEXT;
  receipt_number TEXT;
BEGIN
  -- Use a single sequence for all tenants to guarantee uniqueness
  SELECT nextval('public.receipt_number_seq') INTO next_val;

  -- Create a year-based prefix for readability, e.g., 'RCP-2025-'
  year_prefix := 'RCP-' || to_char(CURRENT_DATE, 'YYYY') || '-';

  -- Combine prefix with the zero-padded sequence value
  receipt_number := year_prefix || lpad(next_val::TEXT, 6, '0');

  RETURN receipt_number;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Sequence for generating receipt numbers
CREATE SEQUENCE IF NOT EXISTS public.receipt_number_seq START 1;
