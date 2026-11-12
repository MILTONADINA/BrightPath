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

COMMIT;
