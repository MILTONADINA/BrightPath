-- FR-016: decisions only. No payment account, credential, routing or execution state.
CREATE TABLE public.provider_decision_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  author_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  operation text NOT NULL CHECK (operation IN ('COLLECTION','REFUND','PAYOUT','MANDATE','TOKENIZE','PROMPT')),
  version integer NOT NULL CHECK (version > 0),
  provider text NOT NULL,
  product_version text NOT NULL,
  country text NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  environment text NOT NULL CHECK (environment IN ('sandbox','live')),
  evidence text NOT NULL,
  reason text NOT NULL,
  allowed boolean NOT NULL,
  valid_from timestamptz NOT NULL,
  valid_until timestamptz NOT NULL CHECK (valid_until > valid_from),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.organizations(tenant_id, id),
  UNIQUE (tenant_id, organization_id, intent_id),
  UNIQUE (tenant_id, organization_id, operation, version),
  UNIQUE (tenant_id, organization_id, id, author_id)
);
CREATE TABLE public.provider_decision_publications (
  draft_id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  author_id uuid NOT NULL,
  publisher_id uuid NOT NULL CHECK (publisher_id <> author_id),
  published_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, organization_id, draft_id, author_id)
    REFERENCES public.provider_decision_drafts(tenant_id, organization_id, id, author_id)
);
ALTER TABLE public.provider_decision_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_decision_publications ENABLE ROW LEVEL SECURITY;
CREATE POLICY provider_draft_private ON public.provider_decision_drafts FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY provider_publication_private ON public.provider_decision_publications FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.provider_decision_drafts, public.provider_decision_publications FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.provider_decision_drafts, public.provider_decision_publications TO service_role;
