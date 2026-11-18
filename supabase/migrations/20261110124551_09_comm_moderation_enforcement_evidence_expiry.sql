-- features/feature-09 round integration: FR-010/FR-006/FR-011 moderation enforcement
-- indexes and FR-004 evidence-hold expiry record (one migration for the round).
BEGIN;

-- features/feature-09 FR-010 / FR-006 / FR-011 (group A-moderation-enforcement).
-- No new table, so no new RLS policy. Indexes for the bounded enforcement and list
-- lookups, plus one nullable column on comm_outbox (RLS already enabled on it).

-- FR-006/FR-010: message-scope restriction lookup by message id.
CREATE INDEX IF NOT EXISTS comm_moderation_restrictions_message_idx
  ON public.comm_moderation_restrictions (tenant_id, message_id, expires_at)
  WHERE scope = 'message';

-- FR-010: conversation_send restriction lookup by author and conversation.
CREATE INDEX IF NOT EXISTS comm_moderation_restrictions_send_idx
  ON public.comm_moderation_restrictions (tenant_id, subject_id, conversation_id, expires_at)
  WHERE scope = 'conversation_send';

-- FR-011: keyset case list (created_at desc, id desc) per tenant.
CREATE INDEX IF NOT EXISTS comm_message_reports_tenant_created_idx
  ON public.comm_message_reports (tenant_id, created_at DESC, id DESC);

-- FR-010/FR-023: the outbox row may carry the conversation message it delivers so a
-- message-scope restriction suppresses it at the effect. Nullable: existing rows and
-- non-conversation sends carry none. The claim/enqueue paths do not fill it yet.
ALTER TABLE public.comm_outbox
  ADD COLUMN IF NOT EXISTS message_id uuid NULL;

-- BP-COMMS-EVIDENCE-PRESERVE-001 (features/feature-09 FR-004): explicit expiry treatment.
-- comm_evidence_holds and comm_evidence_snapshots are append-only (trigger
-- comm_evidence_append_only, migration 20261110162545), so a hold cannot carry a mutable
-- state column. Expiry is recorded instead as one append-only row per hold, written by the
-- CronSecretGuard sweep GET /api/v1/internal/cron/comm-evidence-expiry. No hold or snapshot
-- is updated or deleted on expiry: the held evidence is retained. A legal hold has no
-- hold_until and is never expired by time. Client roles get no direct access; the NestJS
-- backend (service_role) predicates every query on tenant.

CREATE TABLE IF NOT EXISTS public.comm_evidence_hold_expiries (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  hold_id       uuid NOT NULL REFERENCES public.comm_evidence_holds(id) ON DELETE RESTRICT,
  hold_until    timestamptz NOT NULL,
  expired_at    timestamptz NOT NULL,
  recorded_by   text NOT NULL CHECK (recorded_by IN ('expiry_cron')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_evidence_hold_expiries_hold_key UNIQUE (hold_id),
  CONSTRAINT comm_evidence_hold_expiries_after_due CHECK (expired_at >= hold_until)
);

CREATE INDEX IF NOT EXISTS comm_evidence_hold_expiries_tenant_idx
  ON public.comm_evidence_hold_expiries (tenant_id, hold_id);

-- Supports the sweep's due-hold scan (time-limited holds ordered by hold_until).
CREATE INDEX IF NOT EXISTS comm_evidence_holds_due_idx
  ON public.comm_evidence_holds (hold_until)
  WHERE hold_kind = 'time_limited';

-- Append-only, like the hold and snapshot it records.
DROP TRIGGER IF EXISTS comm_evidence_hold_expiries_append_only ON public.comm_evidence_hold_expiries;
CREATE TRIGGER comm_evidence_hold_expiries_append_only
  BEFORE UPDATE OR DELETE ON public.comm_evidence_hold_expiries
  FOR EACH ROW EXECUTE FUNCTION public.comm_evidence_append_only();

ALTER TABLE public.comm_evidence_hold_expiries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS comm_evidence_hold_expiries_deny_direct ON public.comm_evidence_hold_expiries;
CREATE POLICY comm_evidence_hold_expiries_deny_direct ON public.comm_evidence_hold_expiries
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
