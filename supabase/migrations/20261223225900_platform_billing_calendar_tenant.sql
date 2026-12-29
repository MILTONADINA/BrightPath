-- Feature 93 PBR-6 (CTO ruling 2026-12-29): a billing term calendar belongs to
-- one tenant. PROVISIONAL: awaiting the owner. The table is seeded empty and
-- has no publisher, so no stored row changes; were a row present, the NOT NULL
-- column would refuse this migration rather than guess its tenant. Browser
-- roles keep no grant, so the tenant policy admits nobody today.
-- Forward recovery: keep the column; published calendars are billing evidence.
BEGIN;

ALTER TABLE public.billing_term_calendars
  ADD COLUMN tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT;
ALTER TABLE public.billing_term_calendars
  DROP CONSTRAINT billing_term_calendars_country_version_starts_at_key;
ALTER TABLE public.billing_term_calendars
  ADD CONSTRAINT billing_term_calendars_tenant_version_start
    UNIQUE (tenant_id, country, version, starts_at);

DROP POLICY billing_term_calendars_no_browser ON public.billing_term_calendars;
CREATE POLICY billing_term_calendars_select_tenant ON public.billing_term_calendars
  FOR SELECT TO authenticated USING (tenant_id = public.get_user_tenant_id());

COMMENT ON TABLE public.billing_term_calendars IS
  'tenant-scoped immutable published billing term boundaries; seeded empty; publication authority not admitted';
COMMIT;
