-- FR-013 (BP-BLUEPRINT-0585-001): issuer signing keys are append-only key versions with
-- append-only lifecycle events (superseded, revoked). A key row holds PUBLIC key material
-- and an opaque custody reference only; private key material is never stored in the
-- database and is resolved solely inside the signing operation. Backend-only
-- (service_role bypasses RLS); client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.transcript_issuer_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  issuer_id text NOT NULL CHECK (length(btrim(issuer_id)) > 0 AND length(issuer_id) <= 100),
  key_version integer NOT NULL CHECK (key_version >= 1),
  algorithm text NOT NULL CHECK (algorithm = 'ed25519'),
  public_key_pem text NOT NULL CHECK (public_key_pem LIKE '-----BEGIN PUBLIC KEY-----%'),
  custody_ref text NOT NULL CHECK (custody_ref ~ '^[a-z0-9][a-z0-9_.:-]{0,127}$'),
  intent_id uuid NOT NULL,
  registered_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transcript_issuer_keys_version_unique UNIQUE (tenant_id, issuer_id, key_version),
  CONSTRAINT transcript_issuer_keys_intent_unique UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS transcript_issuer_keys_registered_by_fk_idx
  ON public.transcript_issuer_keys (registered_by);

CREATE TABLE IF NOT EXISTS public.transcript_issuer_key_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  issuer_id text NOT NULL CHECK (length(btrim(issuer_id)) > 0 AND length(issuer_id) <= 100),
  key_version integer NOT NULL CHECK (key_version >= 1),
  event_kind text NOT NULL CHECK (event_kind IN ('superseded', 'revoked')),
  superseded_by_version integer CHECK (superseded_by_version IS NULL OR superseded_by_version >= 2),
  reason text NOT NULL CHECK (length(btrim(reason)) > 0 AND length(reason) <= 500),
  intent_id uuid NOT NULL,
  actor_id uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transcript_issuer_key_events_intent_unique UNIQUE (tenant_id, intent_id),
  CONSTRAINT transcript_issuer_key_events_kind_shape CHECK (
    (event_kind = 'superseded') = (superseded_by_version IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS transcript_issuer_key_events_actor_fk_idx
  ON public.transcript_issuer_key_events (actor_id);
CREATE INDEX IF NOT EXISTS transcript_issuer_key_events_key_idx
  ON public.transcript_issuer_key_events (tenant_id, issuer_id, key_version);

CREATE OR REPLACE FUNCTION public.transcript_issuer_keys_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'transcript issuer key rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS transcript_issuer_keys_append_only_guard ON public.transcript_issuer_keys;
CREATE TRIGGER transcript_issuer_keys_append_only_guard
  BEFORE UPDATE OR DELETE ON public.transcript_issuer_keys
  FOR EACH ROW EXECUTE FUNCTION public.transcript_issuer_keys_append_only();

DROP TRIGGER IF EXISTS transcript_issuer_key_events_append_only_guard ON public.transcript_issuer_key_events;
CREATE TRIGGER transcript_issuer_key_events_append_only_guard
  BEFORE UPDATE OR DELETE ON public.transcript_issuer_key_events
  FOR EACH ROW EXECUTE FUNCTION public.transcript_issuer_keys_append_only();

ALTER TABLE public.transcript_issuer_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transcript_issuer_key_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transcript_issuer_keys_deny_direct ON public.transcript_issuer_keys;
CREATE POLICY transcript_issuer_keys_deny_direct ON public.transcript_issuer_keys
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS transcript_issuer_key_events_deny_direct ON public.transcript_issuer_key_events;
CREATE POLICY transcript_issuer_key_events_deny_direct ON public.transcript_issuer_key_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.transcript_issuer_keys FROM anon, authenticated;
REVOKE ALL ON public.transcript_issuer_key_events FROM anon, authenticated;

COMMIT;
