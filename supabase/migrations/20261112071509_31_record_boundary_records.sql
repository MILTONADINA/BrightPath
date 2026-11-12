-- Feature 31 record boundaries: the single migration for the second
-- integration round (messages audience, write-offs and statement receipts,
-- internal transfers, report-card issues and attendance exports).
-- Additive only. Every table enables RLS with a static deny-direct policy;
-- the NestJS backend (service_role) is the only reader and writer.
-- No DO/EXECUTE loops.
BEGIN;

-- ===== messages-audience (was 20261112063557_31_message_audiences.sql) =====
-- Feature 31 record boundaries (US-31.6; FR-025..FR-029).
-- Spec: features/feature-31-record-boundaries.md (Data Model: "Messages:
-- message_audience_snapshots, message_recipient_operations, delivery and read
-- states as separate columns/tables"); BLUEPRINT 10.7 and 17.7.
--
-- 1. message_audience_snapshots: one accepted message and its server-derived
--    audience, committed durably before any per-recipient dispatch. Idempotent by
--    (tenant_id, intent_id). Estimates, exclusions (counted by reason) and
--    committed recipients are separate columns. Body and attachment ids are
--    immutable after acceptance.
-- 2. message_recipient_operations: one row per committed recipient and channel.
--    authorization_outcome is the snapshot-time decision; dispatch_state is the
--    effect-time decision after revalidation (a former recipient is withheld and
--    sees nothing); provider_state and read_state are separate columns and a read
--    is only possible for a dispatched operation.
--
-- Additive only. Both tables enable RLS with static deny-direct policies: the
-- NestJS backend is the only reader and writer (service_role).

CREATE TABLE IF NOT EXISTS public.message_audience_snapshots (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL,
  kind                 text NOT NULL CHECK (kind IN ('class', 'direct', 'group')),
  purpose              text NOT NULL CHECK (purpose ~ '^[a-z0-9_]{1,60}$'),
  sender_user_id       uuid NOT NULL,
  target_class_id      uuid,
  target_user_id       uuid,
  body                 text NOT NULL CHECK (btrim(body) <> '' AND char_length(body) <= 5000),
  attachment_file_ids  uuid[] NOT NULL DEFAULT '{}',
  audience_digest      text NOT NULL CHECK (audience_digest ~ '^[0-9a-f]{64}$'),
  estimated_count      integer NOT NULL CHECK (estimated_count >= 0),
  excluded_count       integer NOT NULL CHECK (excluded_count >= 0),
  committed_count      integer NOT NULL CHECK (committed_count >= 0),
  exclusion_counts     jsonb NOT NULL DEFAULT '{}'::jsonb
                         CHECK (jsonb_typeof(exclusion_counts) = 'object'),
  dispatch_state       text NOT NULL DEFAULT 'accepted'
                         CHECK (dispatch_state IN ('accepted', 'dispatching', 'complete')),
  intent_id            uuid NOT NULL,
  intent_digest        text NOT NULL CHECK (intent_digest ~ '^[0-9a-f]{64}$'),
  accepted_at          timestamptz NOT NULL DEFAULT now(),
  completed_at         timestamptz,
  CONSTRAINT message_audience_snapshots_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT message_audience_snapshots_class_fk
    FOREIGN KEY (tenant_id, organization_id, target_class_id)
    REFERENCES public.classes (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT message_audience_snapshots_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT message_audience_snapshots_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT message_audience_snapshots_counts_ck
    CHECK (estimated_count = excluded_count + committed_count),
  CONSTRAINT message_audience_snapshots_target_ck CHECK (
    (kind = 'class' AND target_class_id IS NOT NULL AND target_user_id IS NULL)
    OR (kind = 'direct' AND target_user_id IS NOT NULL AND target_class_id IS NULL)
    OR (kind = 'group' AND target_class_id IS NULL AND target_user_id IS NULL)
  ),
  CONSTRAINT message_audience_snapshots_attachments_ck
    CHECK (cardinality(attachment_file_ids) <= 5)
);

CREATE INDEX IF NOT EXISTS idx_message_audience_snapshots_sender
  ON public.message_audience_snapshots (tenant_id, organization_id, sender_user_id, accepted_at DESC);

CREATE TABLE IF NOT EXISTS public.message_recipient_operations (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id        uuid NOT NULL,
  snapshot_id            uuid NOT NULL,
  recipient_user_id      uuid NOT NULL,
  channel                text NOT NULL CHECK (channel IN ('in_app')),
  authorization_basis    text NOT NULL CHECK (authorization_basis ~ '^[a-z0-9_]{1,60}$'),
  authorization_outcome  text NOT NULL CHECK (authorization_outcome IN ('authorized')),
  dispatch_state         text NOT NULL DEFAULT 'pending'
                           CHECK (dispatch_state IN ('pending', 'claimed', 'dispatched', 'withheld')),
  withheld_reason        text CHECK (withheld_reason IN ('relationship_revoked', 'sender_authority_revoked')),
  claim_token            uuid,
  lease_until            timestamptz,
  dispatch_attempts      integer NOT NULL DEFAULT 0 CHECK (dispatch_attempts >= 0),
  revalidated_at         timestamptz,
  dispatched_at          timestamptz,
  provider_state         text NOT NULL DEFAULT 'not_requested'
                           CHECK (provider_state IN ('not_requested', 'accepted', 'delivered', 'failed', 'indeterminate')),
  provider_reference     text,
  read_state             text NOT NULL DEFAULT 'unread' CHECK (read_state IN ('unread', 'read')),
  read_at                timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT message_recipient_operations_snapshot_fk
    FOREIGN KEY (tenant_id, organization_id, snapshot_id)
    REFERENCES public.message_audience_snapshots (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT message_recipient_operations_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT message_recipient_operations_recipient_key
    UNIQUE (tenant_id, organization_id, snapshot_id, recipient_user_id, channel),
  CONSTRAINT message_recipient_operations_withheld_ck
    CHECK ((dispatch_state = 'withheld') = (withheld_reason IS NOT NULL)),
  CONSTRAINT message_recipient_operations_dispatched_ck
    CHECK ((dispatch_state = 'dispatched') = (dispatched_at IS NOT NULL)),
  CONSTRAINT message_recipient_operations_read_ck CHECK (
    (read_state = 'unread' AND read_at IS NULL)
    OR (read_state = 'read' AND read_at IS NOT NULL AND dispatch_state = 'dispatched')
  ),
  CONSTRAINT message_recipient_operations_claim_ck
    CHECK ((dispatch_state = 'claimed') = (claim_token IS NOT NULL AND lease_until IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_message_recipient_operations_pending
  ON public.message_recipient_operations (tenant_id, organization_id, snapshot_id, id)
  WHERE dispatch_state IN ('pending', 'claimed');

CREATE INDEX IF NOT EXISTS idx_message_recipient_operations_inbox
  ON public.message_recipient_operations (tenant_id, recipient_user_id, id DESC)
  WHERE dispatch_state = 'dispatched';

-- Accepted content and audience are immutable: only the dispatch lifecycle
-- columns of a snapshot may change, and only forward.
CREATE OR REPLACE FUNCTION public.message_audience_snapshot_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.kind IS DISTINCT FROM OLD.kind
     OR NEW.purpose IS DISTINCT FROM OLD.purpose
     OR NEW.sender_user_id IS DISTINCT FROM OLD.sender_user_id
     OR NEW.target_class_id IS DISTINCT FROM OLD.target_class_id
     OR NEW.target_user_id IS DISTINCT FROM OLD.target_user_id
     OR NEW.body IS DISTINCT FROM OLD.body
     OR NEW.attachment_file_ids IS DISTINCT FROM OLD.attachment_file_ids
     OR NEW.audience_digest IS DISTINCT FROM OLD.audience_digest
     OR NEW.estimated_count IS DISTINCT FROM OLD.estimated_count
     OR NEW.excluded_count IS DISTINCT FROM OLD.excluded_count
     OR NEW.committed_count IS DISTINCT FROM OLD.committed_count
     OR NEW.exclusion_counts IS DISTINCT FROM OLD.exclusion_counts
     OR NEW.intent_id IS DISTINCT FROM OLD.intent_id
     OR NEW.intent_digest IS DISTINCT FROM OLD.intent_digest
     OR NEW.accepted_at IS DISTINCT FROM OLD.accepted_at THEN
    RAISE EXCEPTION 'message.snapshot_immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.dispatch_state = 'complete' AND NEW.dispatch_state <> 'complete' THEN
    RAISE EXCEPTION 'message.snapshot_state_regression' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS message_audience_snapshot_guard ON public.message_audience_snapshots;
CREATE TRIGGER message_audience_snapshot_guard
  BEFORE UPDATE ON public.message_audience_snapshots
  FOR EACH ROW EXECUTE FUNCTION public.message_audience_snapshot_guard();

-- A recipient operation keeps its identity; a terminal dispatch decision is
-- never reopened, and a read is never undone.
CREATE OR REPLACE FUNCTION public.message_recipient_operation_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.snapshot_id IS DISTINCT FROM OLD.snapshot_id
     OR NEW.recipient_user_id IS DISTINCT FROM OLD.recipient_user_id
     OR NEW.channel IS DISTINCT FROM OLD.channel
     OR NEW.authorization_basis IS DISTINCT FROM OLD.authorization_basis
     OR NEW.authorization_outcome IS DISTINCT FROM OLD.authorization_outcome
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'message.recipient_operation_immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.dispatch_state IN ('dispatched', 'withheld')
     AND NEW.dispatch_state IS DISTINCT FROM OLD.dispatch_state THEN
    RAISE EXCEPTION 'message.recipient_operation_terminal' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.read_state = 'read' AND NEW.read_state <> 'read' THEN
    RAISE EXCEPTION 'message.read_state_regression' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS message_recipient_operation_guard ON public.message_recipient_operations;
CREATE TRIGGER message_recipient_operation_guard
  BEFORE UPDATE ON public.message_recipient_operations
  FOR EACH ROW EXECUTE FUNCTION public.message_recipient_operation_guard();

ALTER TABLE public.message_audience_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS message_audience_snapshots_deny_direct ON public.message_audience_snapshots;
CREATE POLICY message_audience_snapshots_deny_direct ON public.message_audience_snapshots
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.message_audience_snapshots FROM anon, authenticated;

ALTER TABLE public.message_recipient_operations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS message_recipient_operations_deny_direct ON public.message_recipient_operations;
CREATE POLICY message_recipient_operations_deny_direct ON public.message_recipient_operations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.message_recipient_operations FROM anon, authenticated;

-- ===== finance-writeoff-statements (was 20261112063615_31_writeoffs_receipts.sql) =====
-- Feature 31 record boundaries, finance (US-31.8; FR-019, FR-020, FR-034).
--
-- finance_writeoffs           one prepared write-off of an outstanding obligation (append-only fact)
-- finance_writeoff_approvals  the separate approval of one write-off; approved_by <> prepared_by
-- statement_receipts          content-addressed receipt versions of an authenticated settlement
-- statement_receipt_deliveries separate recipient delivery operations of one receipt version
--
-- Every table is tenant-scoped and school-scoped (ADR-006 leaf organization_id NOT NULL),
-- RLS is enabled with a static deny-direct policy (the backend reaches these tables only
-- through NestJS/Prisma as service_role), and every table is append-only: history is never
-- updated, deleted or truncated. Write-offs never change the invoice, its payments or their
-- receipts, so the original facts stay reconstructable and attributable.
-- Amounts are numeric(15,2) with a per-row ISO currency; nothing sums across currencies.

CREATE OR REPLACE FUNCTION public.bp_finance_record_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  RAISE EXCEPTION 'finance record table % is append-only', TG_TABLE_NAME
    USING ERRCODE = 'check_violation';
END;
$$;

REVOKE ALL ON FUNCTION public.bp_finance_record_append_only_guard() FROM PUBLIC;

-- ---------------------------------------------------------------------------
-- finance_writeoffs
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.finance_writeoffs (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id     uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  invoice_id          uuid NOT NULL REFERENCES public.invoices(id) ON DELETE NO ACTION,
  student_id          uuid NOT NULL REFERENCES public.students(id) ON DELETE NO ACTION,
  intent_id           uuid NOT NULL,
  request_digest      char(64) NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  currency            char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  amount              numeric(15,2) NOT NULL CHECK (amount > 0),
  reason              text NOT NULL CHECK (btrim(reason) <> '' AND char_length(reason) <= 500),
  policy_version_id   uuid NOT NULL,
  basis_total_amount  numeric(15,2) NOT NULL CHECK (basis_total_amount >= 0),
  basis_amount_paid   numeric(15,2) NOT NULL CHECK (basis_amount_paid >= 0),
  prepared_by         uuid NOT NULL,
  prepared_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT finance_writeoffs_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT finance_writeoffs_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT finance_writeoffs_preparer_key UNIQUE (id, prepared_by),
  CONSTRAINT finance_writeoffs_within_basis CHECK (amount <= basis_total_amount - basis_amount_paid)
);

CREATE INDEX IF NOT EXISTS idx_finance_writeoffs_invoice
  ON public.finance_writeoffs (tenant_id, organization_id, invoice_id, prepared_at DESC, id DESC);

ALTER TABLE public.finance_writeoffs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_writeoffs_deny_direct ON public.finance_writeoffs;
CREATE POLICY finance_writeoffs_deny_direct ON public.finance_writeoffs
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS finance_writeoffs_append_only ON public.finance_writeoffs;
CREATE TRIGGER finance_writeoffs_append_only
  BEFORE UPDATE OR DELETE ON public.finance_writeoffs
  FOR EACH ROW EXECUTE FUNCTION public.bp_finance_record_append_only_guard();

DROP TRIGGER IF EXISTS finance_writeoffs_no_truncate ON public.finance_writeoffs;
CREATE TRIGGER finance_writeoffs_no_truncate
  BEFORE TRUNCATE ON public.finance_writeoffs
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_finance_record_append_only_guard();

-- ---------------------------------------------------------------------------
-- finance_writeoff_approvals
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.finance_writeoff_approvals (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  writeoff_id      uuid NOT NULL,
  intent_id        uuid NOT NULL,
  request_digest   char(64) NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  prepared_by      uuid NOT NULL,
  approved_by      uuid NOT NULL,
  approved_at      timestamptz NOT NULL DEFAULT now(),
  -- Separation of duties is a database fact, not only a service check.
  CONSTRAINT finance_writeoff_approvals_separation CHECK (approved_by <> prepared_by),
  CONSTRAINT finance_writeoff_approvals_writeoff_fk FOREIGN KEY (tenant_id, organization_id, writeoff_id)
    REFERENCES public.finance_writeoffs (tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT finance_writeoff_approvals_preparer_fk FOREIGN KEY (writeoff_id, prepared_by)
    REFERENCES public.finance_writeoffs (id, prepared_by) ON DELETE NO ACTION,
  -- One decision per write-off: a concurrent second approval loses here.
  CONSTRAINT finance_writeoff_approvals_writeoff_key UNIQUE (writeoff_id),
  CONSTRAINT finance_writeoff_approvals_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.finance_writeoff_approvals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_writeoff_approvals_deny_direct ON public.finance_writeoff_approvals;
CREATE POLICY finance_writeoff_approvals_deny_direct ON public.finance_writeoff_approvals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS finance_writeoff_approvals_append_only ON public.finance_writeoff_approvals;
CREATE TRIGGER finance_writeoff_approvals_append_only
  BEFORE UPDATE OR DELETE ON public.finance_writeoff_approvals
  FOR EACH ROW EXECUTE FUNCTION public.bp_finance_record_append_only_guard();

DROP TRIGGER IF EXISTS finance_writeoff_approvals_no_truncate ON public.finance_writeoff_approvals;
CREATE TRIGGER finance_writeoff_approvals_no_truncate
  BEFORE TRUNCATE ON public.finance_writeoff_approvals
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_finance_record_append_only_guard();

-- ---------------------------------------------------------------------------
-- statement_receipts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.statement_receipts (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  payment_id         uuid NOT NULL REFERENCES public.payments(id) ON DELETE NO ACTION,
  student_id         uuid NOT NULL REFERENCES public.students(id) ON DELETE NO ACTION,
  version_no         integer NOT NULL CHECK (version_no >= 1),
  supersedes_id      uuid,
  content_digest     char(64) NOT NULL CHECK (content_digest ~ '^[0-9a-f]{64}$'),
  source_version     char(64) NOT NULL CHECK (source_version ~ '^[0-9a-f]{64}$'),
  currency           char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  amount             numeric(15,2) NOT NULL CHECK (amount >= 0),
  content            jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object'),
  correction_reason  text CHECK (correction_reason IS NULL OR (btrim(correction_reason) <> '' AND char_length(correction_reason) <= 500)),
  intent_id          uuid NOT NULL,
  request_digest     char(64) NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  issued_by          uuid NOT NULL,
  issued_at          timestamptz NOT NULL DEFAULT now(),
  -- Version 1 is the original; every later version is a reasoned, linked correction.
  CONSTRAINT statement_receipts_lineage CHECK (
    (version_no = 1 AND supersedes_id IS NULL AND correction_reason IS NULL)
    OR (version_no > 1 AND supersedes_id IS NOT NULL AND correction_reason IS NOT NULL)
  ),
  CONSTRAINT statement_receipts_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT statement_receipts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT statement_receipts_version_key UNIQUE (tenant_id, payment_id, version_no),
  CONSTRAINT statement_receipts_digest_key UNIQUE (tenant_id, content_digest),
  -- Linear lineage: one successor per version, so two concurrent corrections cannot both win.
  CONSTRAINT statement_receipts_successor_key UNIQUE (supersedes_id),
  CONSTRAINT statement_receipts_supersedes_fk FOREIGN KEY (tenant_id, organization_id, supersedes_id)
    REFERENCES public.statement_receipts (tenant_id, organization_id, id) ON DELETE NO ACTION
);

CREATE INDEX IF NOT EXISTS idx_statement_receipts_payment
  ON public.statement_receipts (tenant_id, organization_id, payment_id, version_no);

ALTER TABLE public.statement_receipts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS statement_receipts_deny_direct ON public.statement_receipts;
CREATE POLICY statement_receipts_deny_direct ON public.statement_receipts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS statement_receipts_append_only ON public.statement_receipts;
CREATE TRIGGER statement_receipts_append_only
  BEFORE UPDATE OR DELETE ON public.statement_receipts
  FOR EACH ROW EXECUTE FUNCTION public.bp_finance_record_append_only_guard();

DROP TRIGGER IF EXISTS statement_receipts_no_truncate ON public.statement_receipts;
CREATE TRIGGER statement_receipts_no_truncate
  BEFORE TRUNCATE ON public.statement_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_finance_record_append_only_guard();

-- ---------------------------------------------------------------------------
-- statement_receipt_deliveries
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.statement_receipt_deliveries (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id        uuid NOT NULL,
  receipt_id             uuid NOT NULL,
  recipient_guardian_id  uuid NOT NULL REFERENCES public.guardians(id) ON DELETE NO ACTION,
  channel                text NOT NULL CHECK (channel IN ('portal')),
  state                  text NOT NULL DEFAULT 'QUEUED' CHECK (state IN ('QUEUED')),
  intent_id              uuid NOT NULL,
  request_digest         char(64) NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  requested_by           uuid NOT NULL,
  requested_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT statement_receipt_deliveries_receipt_fk FOREIGN KEY (tenant_id, organization_id, receipt_id)
    REFERENCES public.statement_receipts (tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT statement_receipt_deliveries_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT statement_receipt_deliveries_recipient_key UNIQUE (receipt_id, recipient_guardian_id, channel)
);

ALTER TABLE public.statement_receipt_deliveries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS statement_receipt_deliveries_deny_direct ON public.statement_receipt_deliveries;
CREATE POLICY statement_receipt_deliveries_deny_direct ON public.statement_receipt_deliveries
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS statement_receipt_deliveries_append_only ON public.statement_receipt_deliveries;
CREATE TRIGGER statement_receipt_deliveries_append_only
  BEFORE UPDATE OR DELETE ON public.statement_receipt_deliveries
  FOR EACH ROW EXECUTE FUNCTION public.bp_finance_record_append_only_guard();

DROP TRIGGER IF EXISTS statement_receipt_deliveries_no_truncate ON public.statement_receipt_deliveries;
CREATE TRIGGER statement_receipt_deliveries_no_truncate
  BEFORE TRUNCATE ON public.statement_receipt_deliveries
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_finance_record_append_only_guard();

-- ===== transfers-enrolment-flutter-attendance (was 20261112064447_31_internal_transfers.sql) =====
-- Feature 31 record boundaries: internal learner transfer (US-31.4; FR-035, FR-036).
-- Spec: features/feature-31-record-boundaries.md (Key Entities: "Transfer: source
-- decision, destination decision, approved packet, handover record"; Data Model:
-- "transfer tables with distinct source and destination decisions; no copied
-- profile"); BLUEPRINT 7.5 Transfer.
--
-- internal_transfers: one request to move a learner between two sibling leaf
-- schools of one tenant. organization_id is the SOURCE leaf school;
-- destination_organization_id is the destination leaf school. The source and
-- destination decisions are separate column groups, made by distinct actors
-- (CHECK). The row holds references only: no learner profile, guardian, payer,
-- debt or conduct field is copied, and the source learner, finance and conduct
-- rows are never written by a transfer (FR-036).
--
-- One open transfer per learner (partial unique index). Every transition is
-- idempotent by its own intent id; decision columns are write-once (trigger).
-- Effective handover, source closure and destination enrolment are later,
-- separate states (BLUEPRINT 7.5) and are not represented here yet.
--
-- Additive only. RLS enabled with a static deny-direct policy: the NestJS backend
-- (service_role) is the only reader and writer.

CREATE TABLE IF NOT EXISTS public.internal_transfers (
  id                           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id              uuid NOT NULL,
  destination_organization_id  uuid NOT NULL,
  learner_id                   uuid NOT NULL,
  effective_date               date NOT NULL,
  state                        text NOT NULL DEFAULT 'requested'
                                 CHECK (state IN ('requested', 'source_approved', 'source_refused',
                                                  'destination_accepted', 'destination_refused')),
  requested_by                 uuid NOT NULL,
  request_intent_id            uuid NOT NULL,
  request_digest               text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  source_decision              text CHECK (source_decision IN ('approve', 'refuse')),
  source_decided_by            uuid,
  source_decided_at            timestamptz,
  source_reason                text CHECK (source_reason IS NULL OR char_length(source_reason) <= 500),
  source_intent_id             uuid,
  source_digest                text CHECK (source_digest IS NULL OR source_digest ~ '^[0-9a-f]{64}$'),
  destination_decision         text CHECK (destination_decision IN ('accept', 'refuse')),
  destination_decided_by       uuid,
  destination_decided_at       timestamptz,
  destination_reason           text CHECK (destination_reason IS NULL OR char_length(destination_reason) <= 500),
  destination_intent_id        uuid,
  destination_digest           text CHECK (destination_digest IS NULL OR destination_digest ~ '^[0-9a-f]{64}$'),
  created_at                   timestamptz NOT NULL DEFAULT now(),
  updated_at                   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT internal_transfers_source_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT internal_transfers_destination_org_fk FOREIGN KEY (tenant_id, destination_organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT internal_transfers_learner_fk FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT internal_transfers_distinct_schools_ck
    CHECK (organization_id <> destination_organization_id),
  CONSTRAINT internal_transfers_request_intent_key UNIQUE (tenant_id, request_intent_id),
  CONSTRAINT internal_transfers_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT internal_transfers_source_complete_ck CHECK (
    (source_decision IS NULL AND source_decided_by IS NULL AND source_decided_at IS NULL
       AND source_intent_id IS NULL AND source_digest IS NULL)
    OR (source_decision IS NOT NULL AND source_decided_by IS NOT NULL AND source_decided_at IS NOT NULL
       AND source_intent_id IS NOT NULL AND source_digest IS NOT NULL)
  ),
  CONSTRAINT internal_transfers_destination_complete_ck CHECK (
    (destination_decision IS NULL AND destination_decided_by IS NULL AND destination_decided_at IS NULL
       AND destination_intent_id IS NULL AND destination_digest IS NULL)
    OR (destination_decision IS NOT NULL AND destination_decided_by IS NOT NULL
       AND destination_decided_at IS NOT NULL AND destination_intent_id IS NOT NULL
       AND destination_digest IS NOT NULL)
  ),
  -- The destination decision follows an approving source decision only.
  CONSTRAINT internal_transfers_decision_order_ck CHECK (
    destination_decision IS NULL OR source_decision = 'approve'
  ),
  -- Independent authority: one actor never makes both decisions (FR-035).
  CONSTRAINT internal_transfers_independent_ck CHECK (
    destination_decided_by IS NULL OR destination_decided_by <> source_decided_by
  ),
  CONSTRAINT internal_transfers_state_ck CHECK (
    (state = 'requested' AND source_decision IS NULL AND destination_decision IS NULL)
    OR (state = 'source_approved' AND source_decision = 'approve' AND destination_decision IS NULL)
    OR (state = 'source_refused' AND source_decision = 'refuse' AND destination_decision IS NULL)
    OR (state = 'destination_accepted' AND destination_decision = 'accept')
    OR (state = 'destination_refused' AND destination_decision = 'refuse')
  )
);

-- One open transfer per learner.
CREATE UNIQUE INDEX IF NOT EXISTS uq_internal_transfers_open_learner
  ON public.internal_transfers (tenant_id, learner_id)
  WHERE state IN ('requested', 'source_approved', 'destination_accepted');

CREATE INDEX IF NOT EXISTS idx_internal_transfers_destination
  ON public.internal_transfers (tenant_id, destination_organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_internal_transfers_source
  ON public.internal_transfers (tenant_id, organization_id, created_at DESC);

-- Request columns are immutable; each decision group is write-once; a terminal
-- state never changes. Source history is never overwritten (FR-035).
CREATE OR REPLACE FUNCTION public.internal_transfer_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.destination_organization_id IS DISTINCT FROM OLD.destination_organization_id
     OR NEW.learner_id IS DISTINCT FROM OLD.learner_id
     OR NEW.effective_date IS DISTINCT FROM OLD.effective_date
     OR NEW.requested_by IS DISTINCT FROM OLD.requested_by
     OR NEW.request_intent_id IS DISTINCT FROM OLD.request_intent_id
     OR NEW.request_digest IS DISTINCT FROM OLD.request_digest
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'transfer.request_immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.source_decision IS NOT NULL AND (
       NEW.source_decision IS DISTINCT FROM OLD.source_decision
       OR NEW.source_decided_by IS DISTINCT FROM OLD.source_decided_by
       OR NEW.source_decided_at IS DISTINCT FROM OLD.source_decided_at
       OR NEW.source_reason IS DISTINCT FROM OLD.source_reason
       OR NEW.source_intent_id IS DISTINCT FROM OLD.source_intent_id
       OR NEW.source_digest IS DISTINCT FROM OLD.source_digest) THEN
    RAISE EXCEPTION 'transfer.source_decision_immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.destination_decision IS NOT NULL AND (
       NEW.destination_decision IS DISTINCT FROM OLD.destination_decision
       OR NEW.destination_decided_by IS DISTINCT FROM OLD.destination_decided_by
       OR NEW.destination_decided_at IS DISTINCT FROM OLD.destination_decided_at
       OR NEW.destination_reason IS DISTINCT FROM OLD.destination_reason
       OR NEW.destination_intent_id IS DISTINCT FROM OLD.destination_intent_id
       OR NEW.destination_digest IS DISTINCT FROM OLD.destination_digest) THEN
    RAISE EXCEPTION 'transfer.destination_decision_immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.state IN ('source_refused', 'destination_refused')
     AND NEW.state IS DISTINCT FROM OLD.state THEN
    RAISE EXCEPTION 'transfer.state_terminal' USING ERRCODE = 'check_violation';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS internal_transfer_guard ON public.internal_transfers;
CREATE TRIGGER internal_transfer_guard
  BEFORE UPDATE ON public.internal_transfers
  FOR EACH ROW EXECUTE FUNCTION public.internal_transfer_guard();

CREATE OR REPLACE FUNCTION public.internal_transfer_no_delete()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'transfer.append_only' USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS internal_transfer_no_delete ON public.internal_transfers;
CREATE TRIGGER internal_transfer_no_delete
  BEFORE DELETE ON public.internal_transfers
  FOR EACH ROW EXECUTE FUNCTION public.internal_transfer_no_delete();

ALTER TABLE public.internal_transfers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS internal_transfers_deny_direct ON public.internal_transfers;
CREATE POLICY internal_transfers_deny_direct ON public.internal_transfers
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.internal_transfers FROM anon, authenticated;

COMMIT;
