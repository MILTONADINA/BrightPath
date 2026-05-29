-- Migration: GDPR consent capture + versioning (user self-service workstream).
--
-- Problem: BrightPath captured no auditable record of a user accepting the
-- Privacy Policy / Terms of Service. profiles.consents (jsonb) existed but is a
-- single overwriteable blob — it cannot prove WHICH version a user accepted, WHEN
-- they accepted it, or that they later withdrew. GDPR Art. 7(1) requires the
-- controller to *demonstrate* consent, which means an append-only, versioned,
-- timestamped record per purpose.
--
-- Solution: a dedicated append-only public.user_consents table. Every accept and
-- every withdrawal is a NEW row (status is never mutated in place), so the full
-- consent history per (user, purpose) is preserved for audit. The application
-- reads "current" consent as the most-recent row per purpose.
--
-- The existing public.data_processing_consents table is mutated in place (it has
-- granted/revoked_at columns on a single row) and tracks marketing/analytics-style
-- processing consent — it has no `version` column and is not append-only, so it
-- cannot satisfy the policy-version-tracking requirement. user_consents is the
-- canonical source for Privacy Policy / Terms acceptance going forward.
--
-- RLS posture: this table IS client-facing. The portal writes a row directly via
-- the Supabase client at signup/onboarding and at withdrawal (an auth-adjacent
-- self-service flow, not a business-data flow). Policies restrict every row to its
-- owner: a user may SELECT and INSERT rows where user_id = auth.uid(). There is
-- deliberately NO UPDATE or DELETE policy — consent history is append-only and
-- immutable from the client. The backend's Prisma `postgres` role (rolbypassrls)
-- can still service-read everything for the gdpr-export-data edge function.

BEGIN;

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.user_consents (
  id          uuid        NOT NULL DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL,
  -- Nullable: consent is captured at SIGNUP, before a tenant exists for the
  -- very first owner. Backfilled / set on subsequent (post-tenant) consents.
  tenant_id   uuid,
  -- Machine key for the consent purpose, e.g. 'privacy_policy', 'terms_of_service'.
  purpose     text        NOT NULL,
  -- Document version the user acted on, e.g. '2026-05-29'. Lets us re-prompt when
  -- a policy changes and prove which text was agreed to.
  version     text        NOT NULL,
  -- true = accepted/granted, false = withdrawn. A withdrawal is a new row.
  accepted    boolean     NOT NULL DEFAULT true,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  -- Best-effort client IP for the audit trail (may be null; INET tolerates it).
  ip_address  inet,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_consents_pkey PRIMARY KEY (id),
  CONSTRAINT user_consents_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES public.profiles (id) ON DELETE CASCADE,
  CONSTRAINT user_consents_tenant_id_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants (id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

-- Hot path: "latest consent per (user, purpose)" — ORDER BY accepted_at DESC.
CREATE INDEX IF NOT EXISTS idx_user_consents_user_purpose
  ON public.user_consents (user_id, purpose, accepted_at DESC);

-- Tenant-scoped audit / export queries.
CREATE INDEX IF NOT EXISTS idx_user_consents_tenant
  ON public.user_consents (tenant_id, accepted_at DESC);

-- ---------------------------------------------------------------------------
-- RLS: owner-scoped SELECT + INSERT only (append-only, no UPDATE/DELETE).
-- auth.uid() is wrapped in (SELECT ...) so it evaluates once per query, not
-- per row (matches 20260504250000_wrap_auth_calls_in_rls_policies.sql).
-- ---------------------------------------------------------------------------

ALTER TABLE public.user_consents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_consents_select_own ON public.user_consents;
CREATE POLICY user_consents_select_own ON public.user_consents
  FOR SELECT TO public
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS user_consents_insert_own ON public.user_consents;
CREATE POLICY user_consents_insert_own ON public.user_consents
  FOR INSERT TO public
  WITH CHECK (user_id = (SELECT auth.uid()));

-- ---------------------------------------------------------------------------
-- Grants: PostgREST exposes the table to the authenticated role; RLS above
-- still confines each role to its own rows. No DELETE/UPDATE grant — the
-- table is append-only from clients.
-- ---------------------------------------------------------------------------

GRANT SELECT, INSERT ON public.user_consents TO authenticated;

COMMIT;
