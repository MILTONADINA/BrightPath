-- Add missing columns to subscription_invoices
ALTER TABLE public.subscription_invoices 
  ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id),
  ADD COLUMN IF NOT EXISTS plan_instance_id UUID REFERENCES public.plan_instances(id),
  ADD COLUMN IF NOT EXISTS subtotal NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tax_amount NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS paid_amount NUMERIC DEFAULT 0,
  ADD COLUMN IF NOT EXISTS issued_at TIMESTAMPTZ DEFAULT now(),
  ADD COLUMN IF NOT EXISTS line_items JSONB,
  ADD COLUMN IF NOT EXISTS usage_snapshot JSONB,
  ADD COLUMN IF NOT EXISTS reminder_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_reminder_sent_at TIMESTAMPTZ;

-- Create subscription_payments table
CREATE TABLE IF NOT EXISTS public.subscription_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_invoice_id UUID REFERENCES public.subscription_invoices(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('mpesa', 'bank_transfer', 'cash', 'cheque', 'card')),
  payment_reference TEXT NOT NULL,
  transaction_ref TEXT,
  phone_number TEXT,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'failed', 'refunded')),
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create billing_history table  
CREATE TABLE IF NOT EXISTS public.billing_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id),
  organization_id UUID REFERENCES public.organizations(id),
  event_type TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  description TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create organization_billing_contacts table
CREATE TABLE IF NOT EXISTS public.organization_billing_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.tenants(id),
  organization_id UUID REFERENCES public.organizations(id),
  billing_email TEXT,
  billing_contact_name TEXT,
  billing_phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id)
);

-- Enable RLS
ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_billing_contacts ENABLE ROW LEVEL SECURITY;

-- RLS Policies for subscription_payments
CREATE POLICY "Org admins view subscription payments"
  ON public.subscription_payments FOR SELECT
  USING (
    subscription_invoice_id IN (
      SELECT id FROM public.subscription_invoices 
      WHERE organization_id IN (
        SELECT organization_id FROM public.org_users WHERE user_id = auth.uid()
      )
      OR tenant_id = get_user_tenant(auth.uid())
    )
    OR has_role(auth.uid(), 'vendor'::app_role)
  );

CREATE POLICY "Vendors manage subscription payments"
  ON public.subscription_payments FOR ALL
  USING (has_role(auth.uid(), 'vendor'::app_role));

-- RLS Policies for billing_history
CREATE POLICY "Org admins view billing history"
  ON public.billing_history FOR SELECT
  USING (
    tenant_id = get_user_tenant(auth.uid())
    OR organization_id IN (
      SELECT organization_id FROM public.org_users WHERE user_id = auth.uid()
    )
    OR has_role(auth.uid(), 'vendor'::app_role)
  );

CREATE POLICY "System insert billing history"
  ON public.billing_history FOR INSERT
  WITH CHECK (true);

-- RLS Policies for organization_billing_contacts
CREATE POLICY "Org admins manage billing contacts"
  ON public.organization_billing_contacts FOR ALL
  USING (
    tenant_id = get_user_tenant(auth.uid())
    OR organization_id IN (
      SELECT organization_id FROM public.org_users WHERE user_id = auth.uid()
    )
  );

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_subscription_invoices_tenant ON public.subscription_invoices(tenant_id);
CREATE INDEX IF NOT EXISTS idx_subscription_payments_invoice ON public.subscription_payments(subscription_invoice_id);
CREATE INDEX IF NOT EXISTS idx_billing_history_tenant ON public.billing_history(tenant_id);
CREATE INDEX IF NOT EXISTS idx_billing_history_org ON public.billing_history(organization_id);

-- Create trigger for updated_at
CREATE TRIGGER update_organization_billing_contacts_updated_at
  BEFORE UPDATE ON public.organization_billing_contacts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();