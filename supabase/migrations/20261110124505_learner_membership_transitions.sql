-- 20261112065316_learner_membership_transitions.sql
-- Feature 22 (BPA-LEARNER-MEMBERSHIP): learner membership transitions.
-- Source draft: f22stage/f22-migration.sql, checked against the spec's
-- Data Model Requirements (tenant_id + ADR-006 leaf organization_id on every
-- table, composite same-scope foreign keys, unique (tenant_id, intent_id) and
-- (tenant_id, item_intent_id), one active membership per learner and period,
-- append-only decisions, corrections, re-entries, stages, packets and staged
-- transfer-in records, static per-table RLS with deny-direct policies).
--
-- decision_id / closed_by_decision_id on learner_memberships are opaque
-- references to the progression decision, re-entry or transfer saga that
-- opened/closed the row (origin disambiguates), so they carry no foreign key.
-- Reversal: DROP the eleven tables, the five trigger functions and
-- bp_learner_membership_append_only; nothing else is altered.
--
-- Feature 22 (BPA-LEARNER-MEMBERSHIP): learner membership transitions.
--
-- Additive expand step only (Rollout step 1): new, empty tables. No backfill
-- from student_enrollments and no contract of promoted_to/transfer_details
-- happens here. Every table carries tenant_id and the ADR-006 leaf
-- organization_id with composite same-scope foreign keys, has RLS enabled and a
-- restrictive deny-direct policy: only the NestJS backend (service_role) reads
-- or writes these rows, and it predicates tenant and leaf on every query.
-- Policy VALUES are never defaulted: progression_policy_versions rows are the
-- school's own (LB-07-ACADEMIC).

BEGIN;

CREATE OR REPLACE FUNCTION public.bp_learner_membership_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'learner_membership.append_only' USING ERRCODE = 'check_violation';
END;
$$;

-- progression_policy_versions ------------------------------------------------
CREATE TABLE IF NOT EXISTS public.progression_policy_versions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL,
  version           integer NOT NULL CHECK (version >= 1),
  programme_type    text NOT NULL CHECK (programme_type ~ '^[a-z][a-z0-9_]{0,63}$'),
  status            text NOT NULL CHECK (status IN ('draft', 'approved', 'superseded')),
  effective_from    date NOT NULL,
  rule_ref          text NOT NULL CHECK (char_length(rule_ref) BETWEEN 1 AND 200),
  required_evidence jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(required_evidence) = 'array'),
  approved_by       uuid,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT progression_policy_versions_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT progression_policy_versions_approved_by CHECK (status = 'draft' OR approved_by IS NOT NULL),
  CONSTRAINT progression_policy_versions_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT progression_policy_versions_version_key UNIQUE (tenant_id, organization_id, version)
);

CREATE OR REPLACE FUNCTION public.progression_policy_versions_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'draft' THEN
      RAISE EXCEPTION 'learner_membership.policy_immutable' USING ERRCODE = 'check_violation';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.status = 'draft' THEN
    RETURN NEW;
  END IF;
  IF OLD.status = 'approved' AND NEW.status = 'superseded'
     AND (to_jsonb(NEW) - 'status') = (to_jsonb(OLD) - 'status') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'learner_membership.policy_immutable' USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS progression_policy_versions_guard ON public.progression_policy_versions;
CREATE TRIGGER progression_policy_versions_guard
  BEFORE UPDATE OR DELETE ON public.progression_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.progression_policy_versions_guard();

-- learner_memberships ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.learner_memberships (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid NOT NULL,
  learner_id            uuid NOT NULL,
  period_id             uuid NOT NULL,
  cohort_id             uuid NOT NULL,
  status                text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
  closed_reason         text CHECK (closed_reason IN ('promoted', 'repeated', 'graduated', 'withdrawn', 'transferred_out')),
  effective_from        date NOT NULL,
  effective_to          date,
  prior_membership_id   uuid,
  decision_id           uuid,
  closed_by_decision_id uuid,
  origin                text NOT NULL CHECK (origin IN ('decision', 'reentry', 'legacy', 'transfer_in')),
  created_by            uuid NOT NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT learner_memberships_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT learner_memberships_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT learner_memberships_prior_fk FOREIGN KEY (tenant_id, organization_id, prior_membership_id)
    REFERENCES public.learner_memberships (tenant_id, organization_id, id),
  CONSTRAINT learner_memberships_learner_fk FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT learner_memberships_cohort_fk FOREIGN KEY (tenant_id, organization_id, cohort_id)
    REFERENCES public.academic_cohort_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT learner_memberships_period_fk FOREIGN KEY (tenant_id, organization_id, period_id)
    REFERENCES public.academic_calendar_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT learner_memberships_not_self_prior CHECK (prior_membership_id IS NULL OR prior_membership_id <> id),
  CONSTRAINT learner_memberships_closed_shape CHECK (
    (status = 'active' AND closed_reason IS NULL AND effective_to IS NULL)
    OR (status = 'closed' AND closed_reason IS NOT NULL AND effective_to IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_learner_memberships_one_active_per_period
  ON public.learner_memberships (tenant_id, learner_id, period_id)
  WHERE status = 'active';
-- FR-016 / FR-013 / SC-004: a membership has at most one successor (promotion,
-- repeat and re-entry each open exactly one new membership referencing the one
-- they follow). The application checks this under a per-learner advisory lock;
-- this index is the database arbiter against a forked history.
CREATE UNIQUE INDEX IF NOT EXISTS uq_learner_memberships_single_successor
  ON public.learner_memberships (tenant_id, organization_id, prior_membership_id)
  WHERE prior_membership_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_learner_memberships_learner
  ON public.learner_memberships (tenant_id, organization_id, learner_id);
CREATE INDEX IF NOT EXISTS idx_learner_memberships_cohort_status
  ON public.learner_memberships (tenant_id, organization_id, cohort_id, status);

-- A membership is never reopened or rewritten: the only update is the single
-- active -> closed transition, which may set only the closure columns.
CREATE OR REPLACE FUNCTION public.learner_memberships_close_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.status = 'active' AND NEW.status = 'closed'
     AND (to_jsonb(NEW) - 'status' - 'closed_reason' - 'effective_to' - 'closed_by_decision_id')
       = (to_jsonb(OLD) - 'status' - 'closed_reason' - 'effective_to' - 'closed_by_decision_id') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'learner_membership.prior_immutable' USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS learner_memberships_close_only ON public.learner_memberships;
CREATE TRIGGER learner_memberships_close_only
  BEFORE UPDATE ON public.learner_memberships
  FOR EACH ROW EXECUTE FUNCTION public.learner_memberships_close_only();
DROP TRIGGER IF EXISTS learner_memberships_no_delete ON public.learner_memberships;
CREATE TRIGGER learner_memberships_no_delete
  BEFORE DELETE ON public.learner_memberships
  FOR EACH ROW EXECUTE FUNCTION public.bp_learner_membership_append_only();

-- progression_decisions --------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.progression_decisions (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid NOT NULL,
  learner_id            uuid NOT NULL,
  kind                  text NOT NULL CHECK (kind IN ('promote', 'repeat', 'graduate')),
  status                text NOT NULL CHECK (status IN ('effective', 'approved', 'pending_prerequisites')),
  apply_mode            text NOT NULL CHECK (apply_mode IN ('immediate', 'batch')),
  policy_version_id     uuid NOT NULL,
  evidence_snapshot_ref text NOT NULL CHECK (char_length(evidence_snapshot_ref) BETWEEN 1 AND 200),
  evidence_components   jsonb NOT NULL CHECK (jsonb_typeof(evidence_components) = 'array'),
  evidence_gaps         text[] NOT NULL DEFAULT '{}',
  reason                text NOT NULL CHECK (char_length(reason) BETWEEN 3 AND 2000),
  conflict_check_ref    text NOT NULL,
  effective_from        date NOT NULL,
  target_cohort_id      uuid,
  notice_ref            text NOT NULL,
  appeal_ref            text NOT NULL,
  source_membership_id  uuid,
  result_membership_id  uuid,
  decided_by            uuid NOT NULL,
  intent_id             uuid NOT NULL,
  request_digest        varchar(64) NOT NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT progression_decisions_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT progression_decisions_policy_fk FOREIGN KEY (tenant_id, organization_id, policy_version_id)
    REFERENCES public.progression_policy_versions (tenant_id, organization_id, id),
  CONSTRAINT progression_decisions_learner_fk FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT progression_decisions_target_cohort_fk FOREIGN KEY (tenant_id, organization_id, target_cohort_id)
    REFERENCES public.academic_cohort_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT progression_decisions_source_fk FOREIGN KEY (tenant_id, organization_id, source_membership_id)
    REFERENCES public.learner_memberships (tenant_id, organization_id, id),
  CONSTRAINT progression_decisions_result_fk FOREIGN KEY (tenant_id, organization_id, result_membership_id)
    REFERENCES public.learner_memberships (tenant_id, organization_id, id),
  CONSTRAINT progression_decisions_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT progression_decisions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT progression_decisions_target CHECK (
    (kind = 'graduate' AND target_cohort_id IS NULL) OR (kind <> 'graduate' AND target_cohort_id IS NOT NULL)),
  CONSTRAINT progression_decisions_pending_only_graduate CHECK (status <> 'pending_prerequisites' OR kind = 'graduate'),
  CONSTRAINT progression_decisions_effect CHECK (status <> 'effective' OR result_membership_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_progression_decisions_learner
  ON public.progression_decisions (tenant_id, organization_id, learner_id);

-- Append-only except one batch application: approved -> effective, setting the effect columns.
CREATE OR REPLACE FUNCTION public.progression_decisions_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.status = 'approved' AND NEW.status = 'effective'
     AND (to_jsonb(NEW) - 'status' - 'source_membership_id' - 'result_membership_id')
       = (to_jsonb(OLD) - 'status' - 'source_membership_id' - 'result_membership_id') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'learner_membership.decision_append_only' USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS progression_decisions_guard ON public.progression_decisions;
CREATE TRIGGER progression_decisions_guard
  BEFORE UPDATE ON public.progression_decisions
  FOR EACH ROW EXECUTE FUNCTION public.progression_decisions_guard();
DROP TRIGGER IF EXISTS progression_decisions_no_delete ON public.progression_decisions;
CREATE TRIGGER progression_decisions_no_delete
  BEFORE DELETE ON public.progression_decisions
  FOR EACH ROW EXECUTE FUNCTION public.bp_learner_membership_append_only();

-- progression_decision_corrections (append-only) ------------------------------
CREATE TABLE IF NOT EXISTS public.progression_decision_corrections (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id               uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id         uuid NOT NULL,
  decision_id             uuid NOT NULL,
  kind                    text NOT NULL CHECK (kind IN ('correction', 'appeal_outcome')),
  outcome                 text NOT NULL CHECK (outcome IN ('upheld', 'revoked', 'amended')),
  reason                  text NOT NULL CHECK (char_length(reason) BETWEEN 3 AND 2000),
  replacement_decision_id uuid,
  original_decided_by     uuid NOT NULL,
  decided_by              uuid NOT NULL,
  intent_id               uuid NOT NULL,
  request_digest          varchar(64) NOT NULL,
  created_at              timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT progression_corrections_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT progression_corrections_decision_fk FOREIGN KEY (tenant_id, organization_id, decision_id)
    REFERENCES public.progression_decisions (tenant_id, organization_id, id),
  CONSTRAINT progression_corrections_replacement_fk FOREIGN KEY (tenant_id, organization_id, replacement_decision_id)
    REFERENCES public.progression_decisions (tenant_id, organization_id, id),
  CONSTRAINT progression_decision_corrections_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT progression_corrections_appeal_reviewer CHECK (kind <> 'appeal_outcome' OR decided_by <> original_decided_by)
);

CREATE INDEX IF NOT EXISTS idx_progression_corrections_decision
  ON public.progression_decision_corrections (tenant_id, organization_id, decision_id);
DROP TRIGGER IF EXISTS progression_decision_corrections_append_only ON public.progression_decision_corrections;
CREATE TRIGGER progression_decision_corrections_append_only
  BEFORE UPDATE OR DELETE ON public.progression_decision_corrections
  FOR EACH ROW EXECUTE FUNCTION public.bp_learner_membership_append_only();

-- progression_reentries (append-only) -----------------------------------------
CREATE TABLE IF NOT EXISTS public.progression_reentries (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL,
  learner_id           uuid NOT NULL,
  prior_membership_id  uuid NOT NULL,
  result_membership_id uuid NOT NULL,
  policy_version_id    uuid NOT NULL,
  target_cohort_id     uuid NOT NULL,
  effective_from       date NOT NULL,
  reason               text NOT NULL CHECK (char_length(reason) BETWEEN 3 AND 2000),
  notice_ref           text NOT NULL,
  conflict_check_ref   text NOT NULL,
  decided_by           uuid NOT NULL,
  intent_id            uuid NOT NULL,
  request_digest       varchar(64) NOT NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT progression_reentries_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT progression_reentries_prior_fk FOREIGN KEY (tenant_id, organization_id, prior_membership_id)
    REFERENCES public.learner_memberships (tenant_id, organization_id, id),
  CONSTRAINT progression_reentries_result_fk FOREIGN KEY (tenant_id, organization_id, result_membership_id)
    REFERENCES public.learner_memberships (tenant_id, organization_id, id),
  CONSTRAINT progression_reentries_policy_fk FOREIGN KEY (tenant_id, organization_id, policy_version_id)
    REFERENCES public.progression_policy_versions (tenant_id, organization_id, id),
  CONSTRAINT progression_reentries_learner_fk FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT progression_reentries_cohort_fk FOREIGN KEY (tenant_id, organization_id, target_cohort_id)
    REFERENCES public.academic_cohort_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT progression_reentries_intent_key UNIQUE (tenant_id, intent_id)
);

DROP TRIGGER IF EXISTS progression_reentries_append_only ON public.progression_reentries;
CREATE TRIGGER progression_reentries_append_only
  BEFORE UPDATE OR DELETE ON public.progression_reentries
  FOR EACH ROW EXECUTE FUNCTION public.bp_learner_membership_append_only();

-- progression_batches and progression_batch_items ------------------------------
CREATE TABLE IF NOT EXISTS public.progression_batches (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  status          text NOT NULL CHECK (status IN ('interrupted', 'completed', 'completed_with_failures')),
  item_count      integer NOT NULL CHECK (item_count BETWEEN 1 AND 100),
  created_by      uuid NOT NULL,
  intent_id       uuid NOT NULL,
  request_digest  varchar(64) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT progression_batches_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT progression_batches_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT progression_batches_intent_key UNIQUE (tenant_id, intent_id)
);

DROP TRIGGER IF EXISTS progression_batches_no_delete ON public.progression_batches;
CREATE TRIGGER progression_batches_no_delete
  BEFORE DELETE ON public.progression_batches
  FOR EACH ROW EXECUTE FUNCTION public.bp_learner_membership_append_only();

CREATE TABLE IF NOT EXISTS public.progression_batch_items (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  batch_id        uuid NOT NULL,
  decision_id     uuid NOT NULL,
  item_intent_id  uuid NOT NULL,
  position        integer NOT NULL CHECK (position >= 0),
  effect_id       uuid,
  outcome         text CHECK (outcome IN ('succeeded', 'failed')),
  outcome_reason  text,
  applied_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT progression_batch_items_batch_fk FOREIGN KEY (tenant_id, organization_id, batch_id)
    REFERENCES public.progression_batches (tenant_id, organization_id, id),
  CONSTRAINT progression_batch_items_decision_fk FOREIGN KEY (tenant_id, organization_id, decision_id)
    REFERENCES public.progression_decisions (tenant_id, organization_id, id),
  CONSTRAINT progression_batch_items_intent_key UNIQUE (tenant_id, item_intent_id),
  CONSTRAINT progression_batch_items_decision_key UNIQUE (batch_id, decision_id),
  CONSTRAINT progression_batch_items_outcome_shape CHECK (
    (outcome IS NULL AND effect_id IS NULL AND applied_at IS NULL)
    OR (outcome = 'succeeded' AND effect_id IS NOT NULL AND applied_at IS NOT NULL)
    OR (outcome = 'failed' AND outcome_reason IS NOT NULL AND applied_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_progression_batch_items_batch
  ON public.progression_batch_items (tenant_id, organization_id, batch_id, position);

-- An item outcome is written once; nothing else on an item ever changes.
CREATE OR REPLACE FUNCTION public.progression_batch_items_outcome_once()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.outcome IS NULL AND NEW.outcome IS NOT NULL
     AND (to_jsonb(NEW) - 'outcome' - 'outcome_reason' - 'effect_id' - 'applied_at')
       = (to_jsonb(OLD) - 'outcome' - 'outcome_reason' - 'effect_id' - 'applied_at') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'learner_membership.batch_item_outcome_once' USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS progression_batch_items_outcome_once ON public.progression_batch_items;
CREATE TRIGGER progression_batch_items_outcome_once
  BEFORE UPDATE ON public.progression_batch_items
  FOR EACH ROW EXECUTE FUNCTION public.progression_batch_items_outcome_once();
DROP TRIGGER IF EXISTS progression_batch_items_no_delete ON public.progression_batch_items;
CREATE TRIGGER progression_batch_items_no_delete
  BEFORE DELETE ON public.progression_batch_items
  FOR EACH ROW EXECUTE FUNCTION public.bp_learner_membership_append_only();

-- transfer_sagas ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transfer_sagas (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  direction       text NOT NULL CHECK (direction IN ('out', 'in')),
  learner_id      uuid,
  counterpart_ref text NOT NULL CHECK (char_length(counterpart_ref) BETWEEN 1 AND 200),
  state           text NOT NULL CHECK (state IN (
    'requested', 'source_approved', 'source_refused', 'staged', 'reconciliation_open',
    'destination_accepted', 'destination_rejected', 'packet_issued', 'handed_over',
    'source_closed', 'destination_failed', 'completed', 'compensated')),
  created_by      uuid NOT NULL,
  intent_id       uuid NOT NULL,
  request_digest  varchar(64) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transfer_sagas_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT transfer_sagas_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT transfer_sagas_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT transfer_sagas_out_learner CHECK (direction = 'in' OR learner_id IS NOT NULL),
  CONSTRAINT transfer_sagas_learner_fk FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT
);

-- Only the state column moves; a terminal saga never moves again.
CREATE OR REPLACE FUNCTION public.transfer_sagas_state_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.state NOT IN ('completed', 'compensated')
     AND (to_jsonb(NEW) - 'state') = (to_jsonb(OLD) - 'state') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'learner_membership.saga_state_only' USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS transfer_sagas_state_only ON public.transfer_sagas;
CREATE TRIGGER transfer_sagas_state_only
  BEFORE UPDATE ON public.transfer_sagas
  FOR EACH ROW EXECUTE FUNCTION public.transfer_sagas_state_only();
DROP TRIGGER IF EXISTS transfer_sagas_no_delete ON public.transfer_sagas;
CREATE TRIGGER transfer_sagas_no_delete
  BEFORE DELETE ON public.transfer_sagas
  FOR EACH ROW EXECUTE FUNCTION public.bp_learner_membership_append_only();

-- transfer_stages (append-only) -----------------------------------------------
CREATE TABLE IF NOT EXISTS public.transfer_stages (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  saga_id         uuid NOT NULL,
  stage           text NOT NULL CHECK (stage IN (
    'source_decision', 'destination_decision', 'admit', 'export', 'handover', 'compensation')),
  outcome         text NOT NULL CHECK (outcome ~ '^[a-z][a-z_]{0,63}$'),
  from_state      text NOT NULL,
  to_state        text NOT NULL,
  evidence_ref    text NOT NULL CHECK (char_length(evidence_ref) BETWEEN 1 AND 200),
  recorded_by     uuid NOT NULL,
  intent_id       uuid NOT NULL,
  request_digest  varchar(64) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transfer_stages_saga_fk FOREIGN KEY (tenant_id, organization_id, saga_id)
    REFERENCES public.transfer_sagas (tenant_id, organization_id, id),
  CONSTRAINT transfer_stages_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_transfer_stages_saga
  ON public.transfer_stages (tenant_id, organization_id, saga_id);
DROP TRIGGER IF EXISTS transfer_stages_append_only ON public.transfer_stages;
CREATE TRIGGER transfer_stages_append_only
  BEFORE UPDATE OR DELETE ON public.transfer_stages
  FOR EACH ROW EXECUTE FUNCTION public.bp_learner_membership_append_only();

-- handover_packets (append-only) ----------------------------------------------
CREATE TABLE IF NOT EXISTS public.handover_packets (
  id                                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id                    uuid NOT NULL,
  saga_id                            uuid NOT NULL,
  approved_fields                    text[] NOT NULL CHECK (cardinality(approved_fields) BETWEEN 1 AND 20),
  payload                            jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  recipient_confirmation_ref         text NOT NULL CHECK (char_length(recipient_confirmation_ref) BETWEEN 1 AND 200),
  basis_ref                          text NOT NULL CHECK (char_length(basis_ref) BETWEEN 1 AND 200),
  expires_at                         timestamptz NOT NULL,
  irreversible_download_acknowledged boolean NOT NULL CHECK (irreversible_download_acknowledged),
  export_ref                         text,
  issued_by                          uuid NOT NULL,
  created_at                         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT handover_packets_saga_fk FOREIGN KEY (tenant_id, organization_id, saga_id)
    REFERENCES public.transfer_sagas (tenant_id, organization_id, id),
  CONSTRAINT handover_packets_expiry CHECK (expires_at > created_at)
);

CREATE INDEX IF NOT EXISTS idx_handover_packets_saga
  ON public.handover_packets (tenant_id, organization_id, saga_id);
DROP TRIGGER IF EXISTS handover_packets_append_only ON public.handover_packets;
CREATE TRIGGER handover_packets_append_only
  BEFORE UPDATE OR DELETE ON public.handover_packets
  FOR EACH ROW EXECUTE FUNCTION public.bp_learner_membership_append_only();

-- transfer_in_records (append-only, staged apart from learner tables) ---------
CREATE TABLE IF NOT EXISTS public.transfer_in_records (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL,
  saga_id              uuid NOT NULL,
  source_ref           text NOT NULL CHECK (char_length(source_ref) BETWEEN 1 AND 200),
  staged_payload       jsonb NOT NULL CHECK (jsonb_typeof(staged_payload) = 'object'),
  reconciliation_state text NOT NULL CHECK (reconciliation_state IN ('staged', 'conflict')),
  candidate_learner_id uuid,
  created_by           uuid NOT NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transfer_in_records_saga_fk FOREIGN KEY (tenant_id, organization_id, saga_id)
    REFERENCES public.transfer_sagas (tenant_id, organization_id, id),
  CONSTRAINT transfer_in_records_candidate_fk FOREIGN KEY (tenant_id, organization_id, candidate_learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_transfer_in_records_saga
  ON public.transfer_in_records (tenant_id, organization_id, saga_id);
DROP TRIGGER IF EXISTS transfer_in_records_append_only ON public.transfer_in_records;
CREATE TRIGGER transfer_in_records_append_only
  BEFORE UPDATE OR DELETE ON public.transfer_in_records
  FOR EACH ROW EXECUTE FUNCTION public.bp_learner_membership_append_only();

-- Row level security: one static block per table. Deny every direct client
-- role; the backend (service_role) bypasses RLS and predicates scope itself.
ALTER TABLE public.progression_policy_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.progression_policy_versions FROM anon, authenticated;
DROP POLICY IF EXISTS progression_policy_versions_deny_direct ON public.progression_policy_versions;
CREATE POLICY progression_policy_versions_deny_direct ON public.progression_policy_versions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.learner_memberships ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.learner_memberships FROM anon, authenticated;
DROP POLICY IF EXISTS learner_memberships_deny_direct ON public.learner_memberships;
CREATE POLICY learner_memberships_deny_direct ON public.learner_memberships
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.progression_decisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.progression_decisions FROM anon, authenticated;
DROP POLICY IF EXISTS progression_decisions_deny_direct ON public.progression_decisions;
CREATE POLICY progression_decisions_deny_direct ON public.progression_decisions
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.progression_decision_corrections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.progression_decision_corrections FROM anon, authenticated;
DROP POLICY IF EXISTS progression_decision_corrections_deny_direct ON public.progression_decision_corrections;
CREATE POLICY progression_decision_corrections_deny_direct ON public.progression_decision_corrections
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.progression_reentries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.progression_reentries FROM anon, authenticated;
DROP POLICY IF EXISTS progression_reentries_deny_direct ON public.progression_reentries;
CREATE POLICY progression_reentries_deny_direct ON public.progression_reentries
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.progression_batches ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.progression_batches FROM anon, authenticated;
DROP POLICY IF EXISTS progression_batches_deny_direct ON public.progression_batches;
CREATE POLICY progression_batches_deny_direct ON public.progression_batches
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.progression_batch_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.progression_batch_items FROM anon, authenticated;
DROP POLICY IF EXISTS progression_batch_items_deny_direct ON public.progression_batch_items;
CREATE POLICY progression_batch_items_deny_direct ON public.progression_batch_items
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.transfer_sagas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.transfer_sagas FROM anon, authenticated;
DROP POLICY IF EXISTS transfer_sagas_deny_direct ON public.transfer_sagas;
CREATE POLICY transfer_sagas_deny_direct ON public.transfer_sagas
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.transfer_stages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.transfer_stages FROM anon, authenticated;
DROP POLICY IF EXISTS transfer_stages_deny_direct ON public.transfer_stages;
CREATE POLICY transfer_stages_deny_direct ON public.transfer_stages
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.handover_packets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.handover_packets FROM anon, authenticated;
DROP POLICY IF EXISTS handover_packets_deny_direct ON public.handover_packets;
CREATE POLICY handover_packets_deny_direct ON public.handover_packets
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.transfer_in_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.transfer_in_records FROM anon, authenticated;
DROP POLICY IF EXISTS transfer_in_records_deny_direct ON public.transfer_in_records;
CREATE POLICY transfer_in_records_deny_direct ON public.transfer_in_records
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
