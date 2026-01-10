-- =====================================================
-- BrightPath - Fix Missing Columns and Tables
-- =====================================================
-- Adds currency and organization_id to payments table
-- Ensures org_users table exists
-- Date: 2025-12-25
-- =====================================================

-- Add currency column to payments if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'payments' 
    AND column_name = 'currency'
  ) THEN
    ALTER TABLE public.payments ADD COLUMN currency VARCHAR(3) DEFAULT 'KES';
    COMMENT ON COLUMN public.payments.currency IS 'ISO 4217 currency code';
  END IF;
END $$;

-- Add organization_id column to payments if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'payments' 
    AND column_name = 'organization_id'
  ) THEN
    ALTER TABLE public.payments ADD COLUMN organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_payments_organization ON payments(organization_id);
  END IF;
END $$;

-- Ensure org_users table exists (for user-organization membership tracking)
CREATE TABLE IF NOT EXISTS public.org_users (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  PRIMARY KEY (user_id, organization_id)
);

-- Enable RLS on org_users
ALTER TABLE public.org_users ENABLE ROW LEVEL SECURITY;

-- Add RLS policy for org_users (tenant-scoped access)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'org_users_tenant_isolation' AND tablename = 'org_users'
  ) THEN
    CREATE POLICY org_users_tenant_isolation ON public.org_users
      FOR ALL
      USING (
        organization_id IN (
          SELECT id FROM organizations 
          WHERE tenant_id IN (
            SELECT tenant_id FROM profiles WHERE id = auth.uid()
          )
        )
      );
  END IF;
END $$;

-- Add fee_type column to fee_structures if it doesn't exist (used by create-test-users.ts)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'fee_structures' 
    AND column_name = 'fee_type'
  ) THEN
    ALTER TABLE public.fee_structures ADD COLUMN fee_type VARCHAR(50);
  END IF;
END $$;

-- Add organization_id column to invoices if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'invoices' 
    AND column_name = 'organization_id'
  ) THEN
    ALTER TABLE public.invoices ADD COLUMN organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_invoices_organization ON invoices(organization_id);
  END IF;
END $$;

-- Add balance_due column to invoices as alias if it doesn't exist
-- Note: invoices already has 'balance' as a generated column, so we skip balance_due

-- Add issued_date column to invoices if it doesn't exist (alias for issue_date)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'invoices' 
    AND column_name = 'issued_date'
  ) THEN
    ALTER TABLE public.invoices ADD COLUMN issued_date DATE;
  END IF;
END $$;

-- Add currency column to invoices if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'invoices' 
    AND column_name = 'currency'
  ) THEN
    ALTER TABLE public.invoices ADD COLUMN currency VARCHAR(3) DEFAULT 'KES';
  END IF;
END $$;
