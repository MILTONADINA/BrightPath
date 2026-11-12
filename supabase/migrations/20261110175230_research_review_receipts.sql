-- BPB-RESEARCH-SUPERVISION FR-013 / US-77.6 - examiner review receipts.
--
-- Expand-only. Adds research_review_receipts: append-only receipt events for one
-- examiner appointment. Each row carries the review deadline (due_at), whether the
-- examiner's receipt is held and whether the programme-required viva is recorded. The
-- current state is the latest row; a lost receipt or an omitted viva therefore stays
-- pending with the original examiner identity (the appointment row is untouched).
-- UNIQUE (tenant_id, intent_id) makes a replay return the committed row.
--
-- Scope: tenant_id and the ADR-006 leaf organization_id, with the composite same-tenant
-- school foreign key. RLS is enabled and anon/authenticated are revoked; the backend
-- (service_role) predicates tenant and school explicitly.

BEGIN;

CREATE TABLE public.research_review_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  appointment_id UUID NOT NULL REFERENCES public.examiner_appointments(id) ON DELETE CASCADE,
  due_at TIMESTAMPTZ NOT NULL,
  receipt_received BOOLEAN NOT NULL,
  viva_recorded BOOLEAN NOT NULL,
  recorded_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_review_receipts_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_review_receipts_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_review_receipts_digest_check
    CHECK (intent_digest ~ '^[a-f0-9]{64}$'),
  CONSTRAINT research_review_receipts_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX research_review_receipts_appointment_idx
  ON public.research_review_receipts (tenant_id, appointment_id, created_at DESC);

ALTER TABLE public.research_review_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.research_review_receipts FROM anon, authenticated;
CREATE POLICY research_review_receipts_deny_direct ON public.research_review_receipts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
