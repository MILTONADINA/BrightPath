-- US-07.7 / FR-007 (BP-HEALTH-REFERRAL-001): a minimum-data clinical referral.
-- The row holds only the minimum summary and purpose, never the health record.
-- Dispatch outcome and clinician follow-up are separate states; there is no
-- "received" value because the platform cannot prove receipt by the recipient.
BEGIN;

CREATE TABLE IF NOT EXISTS public.clinical_referrals (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  learner_id        uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  issuer_actor_id   uuid NOT NULL,
  intent_id         uuid NOT NULL,
  version_no        integer NOT NULL DEFAULT 1 CHECK (version_no >= 1),
  recipient_ref     varchar(64) NOT NULL CHECK (btrim(recipient_ref) <> ''),
  purpose_code      varchar(32) NOT NULL CHECK (btrim(purpose_code) <> ''),
  minimum_summary   text NOT NULL CHECK (btrim(minimum_summary) <> '' AND char_length(minimum_summary) <= 500),
  -- What the platform did with the dispatch request. 'sent' is transmission only.
  dispatch_state    text NOT NULL DEFAULT 'pending'
                    CHECK (dispatch_state IN ('pending', 'sent', 'refused', 'outcome_unknown')),
  -- Professional follow-up by the clinician, separate from dispatch.
  follow_up_state   text NOT NULL DEFAULT 'open'
                    CHECK (follow_up_state IN ('open', 'closed')),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clinical_referrals_tenant_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT clinical_referrals_org_tenant_fk
    FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_clinical_referrals_scope
  ON public.clinical_referrals (tenant_id, organization_id, learner_id, created_at);

ALTER TABLE public.clinical_referrals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS clinical_referrals_deny_direct ON public.clinical_referrals;
CREATE POLICY clinical_referrals_deny_direct ON public.clinical_referrals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
