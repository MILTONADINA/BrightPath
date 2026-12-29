-- BP-TENANT-DELETE-001 (feature 36 FR-019), database half.
--
-- Removing a tenant row cascades into the tables that carry the
-- finance_materialization_generation trigger. Each cascaded delete upserted a
-- generation row for the tenant already gone, so the removal failed on
-- finance_materialization_generations_tenant_id_fkey. The old tenant is now
-- counted only while it still exists: a row removed because its tenant is
-- being removed bumps nothing. The new-tenant branch is unchanged, so a write
-- naming an unknown tenant is still refused.
--
-- The function stays SECURITY DEFINER with an empty search_path. CREATE OR
-- REPLACE keeps its owner and privileges, so no GRANT or REVOKE is repeated.
-- No table, trigger, row or other function changes. No product route hard
-- deletes a tenant, and none is added here.
--
-- Forward recovery: a later additive migration may CREATE OR REPLACE this
-- function with the body from
-- 20260826090000_finance_relation_coherence_materializations.sql; no stored
-- data needs repair.
BEGIN;

CREATE OR REPLACE FUNCTION public.bump_finance_materialization_generation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_old_tenant uuid := NULLIF(to_jsonb(OLD)->>'tenant_id', '')::uuid;
    v_new_tenant uuid := NULLIF(to_jsonb(NEW)->>'tenant_id', '')::uuid;
BEGIN
    -- The cascade runs after the tenants row is deleted, so this transaction
    -- no longer sees it.
    IF v_old_tenant IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.tenants AS tenant WHERE tenant.id = v_old_tenant
    ) THEN
        INSERT INTO public.finance_materialization_generations (
            tenant_id, revision, updated_at
        ) VALUES (v_old_tenant, 1, now())
        ON CONFLICT (tenant_id) DO UPDATE SET
            revision = public.finance_materialization_generations.revision + 1,
            updated_at = now();
    END IF;
    IF v_new_tenant IS NOT NULL AND v_new_tenant IS DISTINCT FROM v_old_tenant THEN
        INSERT INTO public.finance_materialization_generations (
            tenant_id, revision, updated_at
        ) VALUES (v_new_tenant, 1, now())
        ON CONFLICT (tenant_id) DO UPDATE SET
            revision = public.finance_materialization_generations.revision + 1,
            updated_at = now();
    END IF;
    RETURN NULL;
END;
$$;

COMMIT;
