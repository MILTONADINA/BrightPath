-- Comprehensive Database Schema Alignment Migration
-- Adjusts database to match code expectations

-- 1. Fix courses table: ensure 'code' column exists (code expects 'code', not 'course_code')
DO $$
BEGIN
  -- Check if course_code exists and code doesn't
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'courses' AND column_name = 'course_code')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'courses' AND column_name = 'code')
  THEN
    ALTER TABLE public.courses RENAME COLUMN course_code TO code;
  END IF;
  
  -- Ensure code column exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'courses' AND column_name = 'code')
  THEN
    ALTER TABLE public.courses ADD COLUMN code TEXT;
  END IF;
END $$;

-- 2. Add tenant_id to error_logs if missing (code expects it)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'error_logs' AND column_name = 'tenant_id')
  THEN
    ALTER TABLE public.error_logs ADD COLUMN tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_error_logs_tenant_id ON public.error_logs(tenant_id);
  END IF;
END $$;

-- 3. Ensure payment_transactions table has all required columns
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'payment_transactions' AND column_name = 'tenant_id')
  THEN
    ALTER TABLE public.payment_transactions ADD COLUMN tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_payment_transactions_tenant_id ON public.payment_transactions(tenant_id);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'payment_transactions' AND column_name = 'provider_transaction_id')
  THEN
    ALTER TABLE public.payment_transactions ADD COLUMN provider_transaction_id TEXT;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'payment_transactions' AND column_name = 'webhook_payload')
  THEN
    ALTER TABLE public.payment_transactions ADD COLUMN webhook_payload JSONB;
  END IF;
END $$;

-- 4. Ensure invoices table has required columns
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'invoices' AND column_name = 'school_id')
  THEN
    ALTER TABLE public.invoices ADD COLUMN school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_invoices_school_id ON public.invoices(school_id);
  END IF;
END $$;

-- 5. Ensure payments table has required columns for payment providers
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'payments' AND column_name = 'provider_response')
  THEN
    ALTER TABLE public.payments ADD COLUMN provider_response JSONB;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'payments' AND column_name = 'verification_status')
  THEN
    ALTER TABLE public.payments ADD COLUMN verification_status TEXT DEFAULT 'pending';
  END IF;
END $$;

-- 6. Create payment_webhooks table if it doesn't exist (code expects it)
CREATE TABLE IF NOT EXISTS public.payment_webhooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  signature TEXT,
  processed BOOLEAN DEFAULT FALSE,
  processed_at TIMESTAMPTZ,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_webhooks_tenant_id ON public.payment_webhooks(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_webhooks_provider ON public.payment_webhooks(provider);
CREATE INDEX IF NOT EXISTS idx_payment_webhooks_processed ON public.payment_webhooks(processed);

-- Enable RLS
ALTER TABLE public.payment_webhooks ENABLE ROW LEVEL SECURITY;

-- RLS Policies for payment_webhooks
CREATE POLICY "Finance staff can view webhooks"
  ON public.payment_webhooks FOR SELECT
  USING (
    tenant_id = public.get_user_tenant(auth.uid())
    AND (
      public.has_role(auth.uid(), 'finance'::public.app_role)
      OR public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'principal'::public.app_role)
    )
  );

CREATE POLICY "System can insert webhooks"
  ON public.payment_webhooks FOR INSERT
  WITH CHECK (true);

CREATE POLICY "System can update webhooks"
  ON public.payment_webhooks FOR UPDATE
  USING (true);

-- 7. Ensure bank_transfers table exists (code expects it)
CREATE TABLE IF NOT EXISTS public.bank_transfers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  payment_id UUID REFERENCES public.payments(id) ON DELETE CASCADE,
  bank_account_id UUID REFERENCES public.bank_accounts(id) ON DELETE SET NULL,
  reference_number TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  currency TEXT NOT NULL DEFAULT 'KES',
  status TEXT NOT NULL DEFAULT 'pending',
  verified_at TIMESTAMPTZ,
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bank_transfers_tenant_id ON public.bank_transfers(tenant_id);
CREATE INDEX IF NOT EXISTS idx_bank_transfers_payment_id ON public.bank_transfers(payment_id);
CREATE INDEX IF NOT EXISTS idx_bank_transfers_reference ON public.bank_transfers(reference_number);

-- Enable RLS
ALTER TABLE public.bank_transfers ENABLE ROW LEVEL SECURITY;

-- RLS Policies for bank_transfers
CREATE POLICY "Finance staff can manage bank transfers"
  ON public.bank_transfers FOR ALL
  USING (
    tenant_id = public.get_user_tenant(auth.uid())
    AND public.has_role(auth.uid(), 'finance'::public.app_role)
  );

CREATE POLICY "Admins can view bank transfers"
  ON public.bank_transfers FOR SELECT
  USING (
    tenant_id = public.get_user_tenant(auth.uid())
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'principal'::public.app_role)
    )
  );

-- 8. Add missing columns to existing tables based on code expectations
DO $$
BEGIN
  -- Add institution_id to profiles if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'institution_id')
  THEN
    ALTER TABLE public.profiles ADD COLUMN institution_id UUID;
  END IF;
END $$;