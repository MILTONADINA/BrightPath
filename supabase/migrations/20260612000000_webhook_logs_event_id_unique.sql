-- ============================================================================
-- Migration: Unique (provider, event_id) on webhook_logs for webhook idempotency
-- Date: 2026-06-12
-- Purpose: The Stripe webhook handler double-credited invoices when Stripe
--          re-delivered a payment_intent.succeeded event (Stripe guarantees
--          at-least-once delivery, not exactly-once). The fix persists each
--          processed Stripe event.id and drops replays BEFORE any mutation.
--          That requires a UNIQUE key the handler can race a single INSERT
--          against — a duplicate then surfaces as a 23505 unique-violation and
--          the handler short-circuits.
--
--          event_id is nullable (legacy rows / providers that don't carry one),
--          so we use a PARTIAL unique index scoped to non-null event_ids. The
--          (provider, event_id) pair is the key because event ids are only
--          guaranteed unique within a provider's namespace.
-- ============================================================================

-- Drop the old non-unique helper index — the unique index below subsumes it.
DROP INDEX IF EXISTS public.idx_webhook_logs_event_id;

CREATE UNIQUE INDEX IF NOT EXISTS uq_webhook_logs_provider_event_id
    ON public.webhook_logs (provider, event_id)
    WHERE event_id IS NOT NULL;
