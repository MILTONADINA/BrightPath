-- BP-OFFER-RESPOND-001 / FR-007 and BP-APPLICATION-WITHDRAW-001 / FR-009
-- (features/feature-04-admissions.md).
--
-- admission_offer_responses: the one append-only response (ACCEPTED, DECLINED or
-- WITHDRAWN) to one offer version, recorded under current applicant or
-- representative authority. One response per offer and one per intent. The
-- response row carries no membership, enrolment, invoice, payment or guardian
-- column by design: a response creates none of them.
--
-- admission_withdrawals: the one append-only withdrawal of one application, with
-- the authority basis, the offer withdrawn with it (if any) and the capacity
-- outcome. One per application and one per intent. Withdrawal never deletes or
-- rewrites decision, offer, correction or appeal history.
--
-- Also extends admission_offers with the terminal response states ACCEPTED,
-- DECLINED and WITHDRAWN. The existing admission_offers_guard trigger already
-- lets only ISSUED leave ISSUED, so every response state is terminal and an
-- expiry, supersession or response that loses the compare-and-set changes nothing.
--
-- Scope: tenant_id plus the school leaf organization_id (ADR-006) on both tables,
-- with composite same-scope foreign keys. Backend Prisma (service_role) bypasses
-- RLS, so the backend predicates are the isolation boundary; RLS is enabled with
-- static statements and denies every direct anon/authenticated access.

ALTER TABLE public.admission_offers DROP CONSTRAINT IF EXISTS admission_offers_offer_state_check;
ALTER TABLE public.admission_offers
  ADD CONSTRAINT admission_offers_offer_state_check
  CHECK (offer_state IN ('ISSUED', 'SUPERSEDED', 'EXPIRED', 'ACCEPTED', 'DECLINED', 'WITHDRAWN'));

CREATE TABLE IF NOT EXISTS public.admission_offer_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  offer_id uuid NOT NULL,
  application_id uuid NOT NULL,
  response varchar(20) NOT NULL
    CHECK (response IN ('ACCEPTED', 'DECLINED', 'WITHDRAWN')),
  respondent_principal_id uuid NOT NULL,
  authority_basis varchar(40) NOT NULL
    CHECK (authority_basis IN ('APPLICANT', 'REPRESENTATIVE')),
  offer_version integer NOT NULL CHECK (offer_version >= 1),
  capacity_outcome varchar(30) NOT NULL
    CHECK (capacity_outcome IN ('HELD_FOR_ACCEPTANCE', 'RELEASED', 'NONE')),
  intent_id varchar(120) NOT NULL CHECK (length(intent_id) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (response <> 'ACCEPTED' OR capacity_outcome = 'HELD_FOR_ACCEPTANCE'),
  UNIQUE (tenant_id, intent_id),
  UNIQUE (tenant_id, organization_id, offer_id),
  FOREIGN KEY (tenant_id, organization_id, offer_id)
    REFERENCES public.admission_offers (tenant_id, organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.admission_applications (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_admission_offer_responses_application
  ON public.admission_offer_responses (tenant_id, organization_id, application_id);

CREATE TABLE IF NOT EXISTS public.admission_withdrawals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  application_id uuid NOT NULL,
  withdrawn_by uuid NOT NULL,
  authority_basis varchar(40) NOT NULL
    CHECK (authority_basis IN ('APPLICANT', 'REPRESENTATIVE')),
  offer_id uuid,
  capacity_outcome varchar(30) NOT NULL
    CHECK (capacity_outcome IN ('RELEASED', 'NONE')),
  intent_id varchar(120) NOT NULL CHECK (length(intent_id) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, intent_id),
  UNIQUE (tenant_id, organization_id, application_id),
  FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.admission_applications (tenant_id, organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, organization_id, offer_id)
    REFERENCES public.admission_offers (tenant_id, organization_id, id) ON DELETE RESTRICT
);

-- Both tables are append-only history: no UPDATE, no DELETE.
CREATE OR REPLACE FUNCTION public.admission_offer_responses_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'admission offer responses are append-only';
END;
$$;

DROP TRIGGER IF EXISTS admission_offer_responses_append_only ON public.admission_offer_responses;
CREATE TRIGGER admission_offer_responses_append_only
  BEFORE UPDATE OR DELETE ON public.admission_offer_responses
  FOR EACH ROW EXECUTE FUNCTION public.admission_offer_responses_guard();

CREATE OR REPLACE FUNCTION public.admission_withdrawals_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'admission withdrawals are append-only';
END;
$$;

DROP TRIGGER IF EXISTS admission_withdrawals_append_only ON public.admission_withdrawals;
CREATE TRIGGER admission_withdrawals_append_only
  BEFORE UPDATE OR DELETE ON public.admission_withdrawals
  FOR EACH ROW EXECUTE FUNCTION public.admission_withdrawals_guard();

-- RLS: static per-table statements; no direct client access (writes go through
-- NestJS only, CLAUDE.md rule 3).
ALTER TABLE public.admission_offer_responses ENABLE ROW LEVEL SECURITY;

CREATE POLICY admission_offer_responses_deny_direct ON public.admission_offer_responses
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.admission_offer_responses FROM anon, authenticated;

ALTER TABLE public.admission_withdrawals ENABLE ROW LEVEL SECURITY;

CREATE POLICY admission_withdrawals_deny_direct ON public.admission_withdrawals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.admission_withdrawals FROM anon, authenticated;
