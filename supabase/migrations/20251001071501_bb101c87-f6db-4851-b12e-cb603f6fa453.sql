-- Create update_updated_at function in public schema
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create principal transfer requests table
CREATE TABLE public.principal_transfer_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  new_email TEXT NOT NULL,
  reason TEXT,
  status transfer_status NOT NULL DEFAULT 'PENDING',
  decided_by UUID REFERENCES auth.users(id),
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create indexes
CREATE INDEX idx_principal_transfer_tenant_status ON public.principal_transfer_requests(tenant_id, status);

-- Enforce only one PENDING request per tenant
CREATE UNIQUE INDEX uniq_pending_principal_request 
ON public.principal_transfer_requests(tenant_id) 
WHERE status = 'PENDING';

-- Enable RLS
ALTER TABLE public.principal_transfer_requests ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Admins view own tenant requests"
ON public.principal_transfer_requests
FOR SELECT
USING (
  has_role(auth.uid(), 'admin'::app_role) 
  AND tenant_id = get_user_tenant(auth.uid())
);

CREATE POLICY "Admins create transfer requests"
ON public.principal_transfer_requests
FOR INSERT
WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role)
  AND tenant_id = get_user_tenant(auth.uid())
  AND requested_by = auth.uid()
);

CREATE POLICY "Admins cancel pending requests"
ON public.principal_transfer_requests
FOR UPDATE
USING (
  has_role(auth.uid(), 'admin'::app_role)
  AND tenant_id = get_user_tenant(auth.uid())
  AND status = 'PENDING'
  AND requested_by = auth.uid()
)
WITH CHECK (
  status = 'CANCELLED'
);

CREATE POLICY "Vendors view all requests"
ON public.principal_transfer_requests
FOR SELECT
USING (has_role(auth.uid(), 'vendor'::app_role));

CREATE POLICY "Vendors manage requests"
ON public.principal_transfer_requests
FOR UPDATE
USING (has_role(auth.uid(), 'vendor'::app_role))
WITH CHECK (has_role(auth.uid(), 'vendor'::app_role));

-- Add trigger
CREATE TRIGGER update_principal_transfer_requests_updated_at
BEFORE UPDATE ON public.principal_transfer_requests
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();