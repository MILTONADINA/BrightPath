-- Feature 96 — Identity and Enrolment Workflows.
-- BP-BLUEPRINT-0472-001: bounded learner roster batch (<= 1,500 items) with one
-- independent, retained outcome per item and append-only superseding outcomes.
-- BP-INVITATION-REVOKE-001: one immutable revocation fact per invitation.
-- Every table is tenant-scoped (tenant_id NOT NULL) and school-scoped where the
-- record belongs to a leaf school; RLS is enabled with a deny-direct policy (the
-- backend reaches these tables only through NestJS as service_role, which
-- predicates tenant + school explicitly). Additive and backward-compatible.
BEGIN;

CREATE TABLE IF NOT EXISTS public.learner_batches (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id          uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  academic_year_id         uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  created_by               uuid NOT NULL,
  intent_id                uuid NOT NULL,
  idempotency_key          char(64) NOT NULL,
  request_fingerprint      char(64) NOT NULL,
  state                    varchar(32) NOT NULL DEFAULT 'validated'
    CHECK (state IN ('validated', 'processing', 'committed', 'completed_with_failures', 'cancelled')),
  total_items              integer NOT NULL CHECK (total_items BETWEEN 1 AND 1500),
  next_item_index          integer NOT NULL DEFAULT 0 CHECK (next_item_index >= 0),
  pending_count            integer NOT NULL DEFAULT 0 CHECK (pending_count >= 0),
  committed_count          integer NOT NULL DEFAULT 0 CHECK (committed_count >= 0),
  rejected_count           integer NOT NULL DEFAULT 0 CHECK (rejected_count >= 0),
  conflicted_count         integer NOT NULL DEFAULT 0 CHECK (conflicted_count >= 0),
  indeterminate_count      integer NOT NULL DEFAULT 0 CHECK (indeterminate_count >= 0),
  skipped_duplicate_count  integer NOT NULL DEFAULT 0 CHECK (skipped_duplicate_count >= 0),
  lease_owner              uuid,
  lease_expires_at         timestamptz,
  contract_version         integer NOT NULL DEFAULT 1,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  completed_at             timestamptz,
  cancelled_at             timestamptz,
  -- FR-002: committed only when every item committed.
  CONSTRAINT learner_batches_committed_means_all CHECK (
    state <> 'committed' OR committed_count = total_items
  ),
  CONSTRAINT learner_batches_scope_identity_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT learner_batches_idempotency_key UNIQUE (tenant_id, created_by, idempotency_key),
  CONSTRAINT learner_batches_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_learner_batches_scope_created
  ON public.learner_batches (tenant_id, organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.learner_batch_items (
  tenant_id           uuid NOT NULL,
  organization_id     uuid NOT NULL,
  batch_id            uuid NOT NULL,
  item_index          integer NOT NULL CHECK (item_index BETWEEN 0 AND 1499),
  item_id             uuid NOT NULL DEFAULT gen_random_uuid(),
  learner_number      varchar(100) NOT NULL CHECK (btrim(learner_number) <> ''),
  first_name          varchar(100) NOT NULL,
  last_name           varchar(100) NOT NULL,
  grade_level_id      uuid NOT NULL,
  class_section_id    uuid NOT NULL,
  requested_status    varchar(32) NOT NULL CHECK (requested_status IN ('enrolled')),
  date_of_birth       date,
  gender              varchar(20),
  duplicate_of_index  integer,
  validation_code     varchar(80),
  outcome             varchar(32) NOT NULL DEFAULT 'pending'
    CHECK (outcome IN ('pending', 'committed', 'rejected', 'conflicted', 'indeterminate', 'skipped_duplicate')),
  error_code          varchar(80),
  policy_version      varchar(80),
  capacity_snapshot   jsonb,
  effect_id           uuid,
  student_id          uuid,
  enrollment_id       uuid,
  decided_at          timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, batch_id, item_index),
  CONSTRAINT learner_batch_items_batch_fk FOREIGN KEY (tenant_id, organization_id, batch_id)
    REFERENCES public.learner_batches (tenant_id, organization_id, id) ON DELETE CASCADE,
  CONSTRAINT learner_batch_items_item_id_key UNIQUE (item_id),
  CONSTRAINT learner_batch_items_effect_id_key UNIQUE (effect_id),
  -- A committed item always carries its effect and resulting ids (FR-001).
  CONSTRAINT learner_batch_items_committed_has_effect CHECK (
    outcome <> 'committed'
    OR (effect_id IS NOT NULL AND student_id IS NOT NULL AND enrollment_id IS NOT NULL)
  ),
  CONSTRAINT learner_batch_items_failure_has_code CHECK (
    outcome IN ('pending', 'committed') OR error_code IS NOT NULL
  )
);

-- One item per school learner number per batch; in-batch repeats are retained as
-- skipped_duplicate rows pointing at their first occurrence.
CREATE UNIQUE INDEX IF NOT EXISTS learner_batch_items_learner_number_key
  ON public.learner_batch_items (tenant_id, batch_id, learner_number)
  WHERE duplicate_of_index IS NULL;

CREATE INDEX IF NOT EXISTS idx_learner_batch_items_outcome
  ON public.learner_batch_items (tenant_id, batch_id, outcome, item_index);

CREATE TABLE IF NOT EXISTS public.learner_batch_item_supersessions (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL,
  organization_id          uuid NOT NULL,
  batch_id                 uuid NOT NULL,
  item_index               integer NOT NULL,
  sequence                 integer NOT NULL CHECK (sequence >= 1),
  kind                     varchar(20) NOT NULL CHECK (kind IN ('correction', 'exception', 'appeal')),
  reason_class             varchar(40) NOT NULL,
  prior_outcome            varchar(32) NOT NULL,
  outcome                  varchar(32) NOT NULL
    CHECK (outcome IN ('withdrawn', 'resubmission_required', 'upheld')),
  withdrawn_enrollment_id  uuid,
  actor_id                 uuid NOT NULL,
  intent_id                uuid NOT NULL,
  created_at               timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT learner_batch_item_supersessions_item_fk FOREIGN KEY (tenant_id, batch_id, item_index)
    REFERENCES public.learner_batch_items (tenant_id, batch_id, item_index) ON DELETE RESTRICT,
  CONSTRAINT learner_batch_item_supersessions_batch_fk FOREIGN KEY (tenant_id, organization_id, batch_id)
    REFERENCES public.learner_batches (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT learner_batch_item_supersessions_sequence_key UNIQUE (tenant_id, batch_id, item_index, sequence),
  CONSTRAINT learner_batch_item_supersessions_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE IF NOT EXISTS public.invitation_revocations (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  -- The invitation's own school; NULL only for a tenant-wide (administrator)
  -- invitation and never read as a wildcard.
  organization_id  uuid REFERENCES public.organizations(id) ON DELETE RESTRICT,
  invitation_id    uuid NOT NULL REFERENCES public.user_invitations_v2(id) ON DELETE CASCADE,
  base_version     varchar(40) NOT NULL,
  revoked_version  varchar(40) NOT NULL,
  actor_id         uuid NOT NULL,
  reason_class     varchar(40) NOT NULL CHECK (reason_class IN (
    'sent_in_error', 'wrong_recipient', 'wrong_role', 'no_longer_required', 'suspected_compromise'
  )),
  intended_grant   varchar(50) NOT NULL,
  intent_id        uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT invitation_revocations_invitation_key UNIQUE (invitation_id),
  CONSTRAINT invitation_revocations_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_invitation_revocations_scope
  ON public.invitation_revocations (tenant_id, organization_id, created_at DESC);

-- Append-only facts: supersessions and revocations are never updated or deleted.
CREATE OR REPLACE FUNCTION public.bp_feature96_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  RAISE EXCEPTION 'append-only table %: % is not permitted', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'P0001';
END;
$$;

DROP TRIGGER IF EXISTS learner_batch_item_supersessions_append_only ON public.learner_batch_item_supersessions;
CREATE TRIGGER learner_batch_item_supersessions_append_only
  BEFORE UPDATE OR DELETE ON public.learner_batch_item_supersessions
  FOR EACH ROW EXECUTE FUNCTION public.bp_feature96_append_only_guard();

DROP TRIGGER IF EXISTS invitation_revocations_append_only ON public.invitation_revocations;
CREATE TRIGGER invitation_revocations_append_only
  BEFORE UPDATE OR DELETE ON public.invitation_revocations
  FOR EACH ROW EXECUTE FUNCTION public.bp_feature96_append_only_guard();

ALTER TABLE public.learner_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learner_batch_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learner_batch_item_supersessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitation_revocations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS learner_batches_deny_direct ON public.learner_batches;
CREATE POLICY learner_batches_deny_direct ON public.learner_batches
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS learner_batch_items_deny_direct ON public.learner_batch_items;
CREATE POLICY learner_batch_items_deny_direct ON public.learner_batch_items
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS learner_batch_item_supersessions_deny_direct ON public.learner_batch_item_supersessions;
CREATE POLICY learner_batch_item_supersessions_deny_direct ON public.learner_batch_item_supersessions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS invitation_revocations_deny_direct ON public.invitation_revocations;
CREATE POLICY invitation_revocations_deny_direct ON public.invitation_revocations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.learner_batches FROM anon, authenticated;
REVOKE ALL ON public.learner_batch_items FROM anon, authenticated;
REVOKE ALL ON public.learner_batch_item_supersessions FROM anon, authenticated;
REVOKE ALL ON public.invitation_revocations FROM anon, authenticated;

COMMIT;
