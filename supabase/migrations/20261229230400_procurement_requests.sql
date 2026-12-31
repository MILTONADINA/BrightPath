-- J109/J110: immutable requests, exact prices, append-only stage facts.
CREATE TABLE public.procurement_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  requester_id uuid NOT NULL,
  policy_id uuid NOT NULL REFERENCES public.finance_approval_policies(id),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, intent_id),
  UNIQUE (tenant_id, organization_id, id, currency),
  UNIQUE (tenant_id, organization_id, id, requester_id)
);
CREATE INDEX ON public.procurement_requests (tenant_id, organization_id, created_at, id);
CREATE TABLE public.procurement_lines (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  request_id uuid NOT NULL,
  position integer NOT NULL CHECK (position BETWEEN 0 AND 49),
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id),
  supplier_name varchar(255) NOT NULL,
  description varchar(160) NOT NULL CHECK (length(trim(description)) > 0),
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 9999),
  amount numeric(14,4) NOT NULL CHECK (amount > 0 AND amount <> 'NaN'::numeric),
  currency char(3) NOT NULL,
  PRIMARY KEY (tenant_id, organization_id, request_id, position),
  FOREIGN KEY (tenant_id, organization_id, request_id, currency)
    REFERENCES public.procurement_requests(tenant_id, organization_id, id, currency)
    ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE TABLE public.procurement_decisions (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  request_id uuid NOT NULL,
  requester_id uuid NOT NULL,
  action varchar(8) NOT NULL CHECK (action IN ('APPROVE','RECEIVE')),
  actor_id uuid NOT NULL CHECK (actor_id <> requester_id),
  reason varchar(500) NOT NULL CHECK (length(trim(reason)) > 0),
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, organization_id, request_id, action),
  UNIQUE (tenant_id, organization_id, request_id, actor_id),
  UNIQUE (tenant_id, organization_id, intent_id),
  FOREIGN KEY (tenant_id, organization_id, request_id, requester_id)
    REFERENCES public.procurement_requests(tenant_id, organization_id, id, requester_id)
    ON DELETE RESTRICT ON UPDATE RESTRICT
);
ALTER TABLE public.procurement_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY procurement_requests_backend ON public.procurement_requests
  FOR ALL TO service_role USING (true) WITH CHECK (true);
REVOKE ALL ON public.procurement_requests FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.procurement_requests TO service_role;
ALTER TABLE public.procurement_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY procurement_lines_backend ON public.procurement_lines
  FOR ALL TO service_role USING (true) WITH CHECK (true);
REVOKE ALL ON public.procurement_lines FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.procurement_lines TO service_role;
ALTER TABLE public.procurement_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY procurement_decisions_backend ON public.procurement_decisions
  FOR ALL TO service_role USING (true) WITH CHECK (true);
REVOKE ALL ON public.procurement_decisions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.procurement_decisions TO service_role;
