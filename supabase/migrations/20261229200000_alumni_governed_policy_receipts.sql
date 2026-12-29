-- Additive receipts only: no historical policy, grant, response or dispatch is changed.
-- Forward recovery: nothing existing is altered, so stop the writers (revoke the
-- service_role insert) and correct with a later migration; retained receipts are
-- not edited or deleted.
CREATE TABLE public.alumni_governed_policy_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  stream text NOT NULL,
  version_no integer NOT NULL CHECK (version_no > 0),
  operation text NOT NULL CHECK (operation IN ('QUIET_PROPOSE', 'QUIET_PUBLISH', 'FEEDBACK_GRANT', 'FEEDBACK_WITHDRAW')),
  actor_id uuid NOT NULL,
  subject_id uuid NOT NULL,
  target_id uuid,
  supersedes_id uuid,
  reason text NOT NULL CHECK (length(trim(reason)) > 0),
  evidence_ref text NOT NULL CHECK (length(trim(evidence_ref)) > 0),
  provenance text NOT NULL CHECK (length(trim(provenance)) > 0),
  -- Every value of a receipt is typed; no JSON (feature 14 FR-008). Which of
  -- them a receipt carries is its operation's.
  timezone text,
  start_minute integer CHECK (start_minute BETWEEN 0 AND 1439),
  end_minute integer CHECK (end_minute BETWEEN 0 AND 1439),
  effective_from timestamptz(6),
  effective_until timestamptz(6),
  min_cohort integer CHECK (min_cohort > 0),
  mode text CHECK (mode = 'DENY'),
  purpose text CHECK (purpose IN ('NEWSLETTER', 'EVENT_REMINDER', 'EMERGENCY',
    'FUNDRAISING', 'EVENT_FEEDBACK')),
  channel text CHECK (channel IN ('SMS', 'WHATSAPP')),
  audience text,
  budget_reference text,
  expires_at timestamptz(6),
  amount_minor bigint CHECK (amount_minor > 0),
  currency char(3) CHECK (currency ~ '^[A-Z]{3}$'),
  event_id uuid,
  participant_id uuid,
  proposal_id uuid,
  request_id uuid,
  intent_id text NOT NULL CHECK (length(trim(intent_id)) > 0),
  intent_digest text NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT alumni_policy_stream_version UNIQUE (tenant_id, organization_id, stream, version_no),
  CONSTRAINT alumni_policy_intent UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT alumni_policy_receipt_scope UNIQUE (id, tenant_id, organization_id, stream),
  CONSTRAINT alumni_policy_school_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id) ON DELETE NO ACTION,
  CONSTRAINT alumni_policy_previous_scope_fk FOREIGN KEY (supersedes_id, tenant_id, organization_id, stream)
    REFERENCES public.alumni_governed_policy_receipts(id, tenant_id, organization_id, stream) ON DELETE NO ACTION,
  CONSTRAINT alumni_policy_independent_publisher CHECK (operation <> 'QUIET_PUBLISH' OR actor_id <> subject_id)
);
ALTER TABLE public.alumni_governed_policy_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_governed_policy_receipts FROM anon, authenticated;
GRANT SELECT, INSERT ON public.alumni_governed_policy_receipts TO service_role;
REVOKE UPDATE, DELETE, TRUNCATE ON public.alumni_governed_policy_receipts FROM service_role;
CREATE POLICY alumni_policy_deny_direct ON public.alumni_governed_policy_receipts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE FUNCTION public.alumni_policy_receipt_immutable() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'ALUMNI_POLICY_HISTORY_IMMUTABLE';
END;
$$;
CREATE TRIGGER alumni_policy_receipt_no_change
  BEFORE UPDATE OR DELETE ON public.alumni_governed_policy_receipts
  FOR EACH ROW EXECUTE FUNCTION public.alumni_policy_receipt_immutable();
CREATE TRIGGER alumni_policy_receipt_no_truncate
  BEFORE TRUNCATE ON public.alumni_governed_policy_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.alumni_policy_receipt_immutable();
