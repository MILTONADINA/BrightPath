-- Security operations — patrol rounds for the campus security team (native app
-- field workflow; must work offline). Tenant-scoped with the standard RLS
-- pattern. Served by the backend /security-ops endpoints; tenant_id + officer_id
-- resolved from the JWT, never trusted from the client. Clients supply the id so
-- offline replay is an idempotent upsert.
--
-- NOTE: a richer `security_incidents` table already exists in the remote DB
-- (incident_type/title/description/location/occurred_at/reported_by/severity/
-- status/witnesses/persons_involved/action_taken/resolution/…), RLS-enabled with
-- a tenant policy — the security feature reuses it rather than redefining it.
-- This migration only adds the new patrol-rounds table.

CREATE TABLE IF NOT EXISTS public.security_rounds (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  officer_id    uuid,
  checkpoint    text NOT NULL,
  round_time    timestamptz NOT NULL DEFAULT now(),
  status        text NOT NULL DEFAULT 'clear',
  notes         text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.security_rounds ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='security_rounds_tenant_iso' AND polrelid='public.security_rounds'::regclass) THEN
    CREATE POLICY security_rounds_tenant_iso ON public.security_rounds
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_security_rounds_tenant ON public.security_rounds(tenant_id);
CREATE INDEX IF NOT EXISTS idx_security_rounds_time   ON public.security_rounds(round_time DESC);
