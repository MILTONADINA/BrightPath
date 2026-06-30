-- Migration: GDPR right-to-erasure request log (user self-service workstream).
--
-- Problem: the gdpr-delete-data edge function recorded a user's right-to-erasure
-- request by writing to a `gdpr_requests` table that never existed in any
-- migration (and by setting profiles columns `deletion_requested_at` /
-- `is_active` that also do not exist). PostgREST rejected both writes, the
-- function's fail-closed guard returned HTTP 500, and every user clicking
-- "delete my data" got an error — their legally-mandated (GDPR Art. 17) erasure
-- request was never durably recorded for the 30-day batch erasure job to act on.
--
-- Solution: a durable public.gdpr_requests table. Each erasure (or future
-- export/rectification) request is one row. The 30-day batch job keys on
-- status = 'pending'. Modeled on the user_consents self-service artifact
-- (20260529195500_user_consents.sql): client-facing, owner-scoped RLS.
--
-- RLS posture: this table IS client-facing in the sense that the gdpr-delete-data
-- edge function inserts rows on the caller's behalf using the caller's own JWT
-- (the edge client is built with the caller's Authorization header, so RLS
-- applies). Policies confine every row to its owner: a user may SELECT and INSERT
-- rows where user_id = auth.uid(). There is deliberately NO UPDATE or DELETE
-- policy from clients — request status transitions ('pending' -> 'completed') are
-- performed by the backend's Prisma `postgres` role (rolbypassrls) in the batch
-- erasure job. user_id is immutable from the client.

BEGIN;

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.gdpr_requests (
  id           uuid        NOT NULL DEFAULT gen_random_uuid(),
  user_id      uuid        NOT NULL,
  -- Nullable: the very first owner may request erasure before a tenant exists.
  tenant_id    uuid,
  -- Machine key for the request kind: 'delete' (erasure), 'export', etc.
  request_type text        NOT NULL DEFAULT 'delete',
  -- 'pending' -> consumed by the 30-day batch erasure job -> 'completed'.
  status       text        NOT NULL DEFAULT 'pending',
  -- Optional free-text reason the user supplied in the deletion dialog.
  reason       text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT gdpr_requests_pkey PRIMARY KEY (id),
  CONSTRAINT gdpr_requests_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES public.profiles (id) ON DELETE CASCADE,
  CONSTRAINT gdpr_requests_tenant_id_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants (id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

-- Hot path for the batch erasure job: pending requests, oldest first.
CREATE INDEX IF NOT EXISTS idx_gdpr_requests_status
  ON public.gdpr_requests (status, created_at);

-- Owner lookups ("have I already requested deletion?").
CREATE INDEX IF NOT EXISTS idx_gdpr_requests_user
  ON public.gdpr_requests (user_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- RLS: owner-scoped SELECT + INSERT only (status transitions are server-side).
-- auth.uid() is wrapped in (SELECT ...) so it evaluates once per query, not
-- per row (matches 20260504250000_wrap_auth_calls_in_rls_policies.sql).
-- ---------------------------------------------------------------------------

ALTER TABLE public.gdpr_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS gdpr_requests_select_own ON public.gdpr_requests;
CREATE POLICY gdpr_requests_select_own ON public.gdpr_requests
  FOR SELECT TO public
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS gdpr_requests_insert_own ON public.gdpr_requests;
CREATE POLICY gdpr_requests_insert_own ON public.gdpr_requests
  FOR INSERT TO public
  WITH CHECK (user_id = (SELECT auth.uid()));

-- ---------------------------------------------------------------------------
-- Grants: PostgREST exposes the table to the authenticated role; RLS above
-- still confines each role to its own rows. No DELETE/UPDATE grant — request
-- status transitions are performed server-side by the batch erasure job.
-- ---------------------------------------------------------------------------

GRANT SELECT, INSERT ON public.gdpr_requests TO authenticated;

COMMIT;
