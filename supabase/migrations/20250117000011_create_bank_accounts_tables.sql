-- Create bank_accounts table for storing connected bank accounts
CREATE TABLE IF NOT EXISTS public.bank_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  bank_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  account_type TEXT CHECK (account_type IN ('checking', 'savings', 'current', 'other')),
  currency TEXT NOT NULL DEFAULT 'KES',
  balance NUMERIC DEFAULT 0,
  provider TEXT, -- 'plaid', 'yodlee', 'manual', etc.
  provider_account_id TEXT, -- External provider account ID
  access_token TEXT, -- Encrypted access token for OAuth providers
  is_active BOOLEAN DEFAULT true,
  last_sync_at TIMESTAMPTZ,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, account_number, bank_name)
);

-- Create bank_transactions table for storing bank transaction history
CREATE TABLE IF NOT EXISTS public.bank_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  bank_account_id UUID NOT NULL REFERENCES public.bank_accounts(id) ON DELETE CASCADE,
  transaction_date TIMESTAMPTZ NOT NULL,
  description TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('credit', 'debit')),
  balance_after NUMERIC,
  reference_number TEXT,
  category TEXT,
  is_reconciled BOOLEAN DEFAULT false,
  reconciled_with_payment_id UUID REFERENCES public.payments(id),
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_transactions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for bank_accounts
CREATE POLICY "Tenant admins manage bank accounts"
  ON public.bank_accounts
  FOR ALL
  USING (
    tenant_id = get_user_tenant(auth.uid())
    AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role) OR has_role(auth.uid(), 'finance'::app_role))
  );

CREATE POLICY "Tenant staff view bank accounts"
  ON public.bank_accounts
  FOR SELECT
  USING (
    tenant_id = get_user_tenant(auth.uid())
    AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role) OR has_role(auth.uid(), 'finance'::app_role) OR has_role(auth.uid(), 'principal'::app_role))
  );

-- RLS Policies for bank_transactions
CREATE POLICY "Tenant admins manage bank transactions"
  ON public.bank_transactions
  FOR ALL
  USING (
    tenant_id = get_user_tenant(auth.uid())
    AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role) OR has_role(auth.uid(), 'finance'::app_role))
  );

CREATE POLICY "Tenant staff view bank transactions"
  ON public.bank_transactions
  FOR SELECT
  USING (
    tenant_id = get_user_tenant(auth.uid())
    AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role) OR has_role(auth.uid(), 'finance'::app_role) OR has_role(auth.uid(), 'principal'::app_role))
  );

-- Indexes
CREATE INDEX idx_bank_accounts_tenant_id ON public.bank_accounts(tenant_id);
CREATE INDEX idx_bank_accounts_active ON public.bank_accounts(tenant_id, is_active) WHERE is_active = true;
CREATE INDEX idx_bank_transactions_account_id ON public.bank_transactions(bank_account_id);
CREATE INDEX idx_bank_transactions_tenant_id ON public.bank_transactions(tenant_id);
CREATE INDEX idx_bank_transactions_date ON public.bank_transactions(transaction_date DESC);
CREATE INDEX idx_bank_transactions_reconciled ON public.bank_transactions(is_reconciled) WHERE is_reconciled = false;

-- Triggers
CREATE TRIGGER update_bank_accounts_updated_at
  BEFORE UPDATE ON public.bank_accounts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_bank_transactions_updated_at
  BEFORE UPDATE ON public.bank_transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

