-- FR-006, US-59.3 (BP-BLUEPRINT-0752-001, feature 59): a maintenance completion
-- binds the exact asset, the school leaf, the school-local and canonical
-- instants and structured parts/meter findings; an asset with an open,
-- unaccepted work order cannot return to service; a correction is a new row
-- that supersedes the original and never rewrites it.
--
-- 1. assets and maintenance_requests gain a (id, tenant_id, organization_id)
--    unique key so children can hold composite same-scope foreign keys.
-- 2. maintenance_requests.asset_id (nullable): the asset the work order is for.
--    Composite FK to assets on (asset_id, tenant_id, organization_id), so the
--    asset must sit in the work order's tenant AND school leaf. A work order with
--    an asset must name its school (CHECK), because a NULL organization_id
--    would let MATCH SIMPLE skip the composite FK.
-- 3. maintenance_completions.organization_id (NOT NULL, school leaf) backfilled
--    from its work order, with a composite FK to maintenance_requests. If a
--    completion's work order has no school, SET NOT NULL stops the migration;
--    assign the work order's school first (UPDATE public.maintenance_requests
--    SET organization_id = <school id> WHERE id = <work order id>) and re-run.
--    Nothing is guessed. The backfill UPDATE runs with the append-only trigger
--    disabled for this one statement only (owner-run migration, no client).
-- 4. maintenance_completions.asset_id, performed_local_date/_time/_timezone
--    (derived server-side from the tenant timezone; organizations has no
--    timezone column) and findings_detail (structured parts and meter readings,
--    jsonb object). The free-text findings column is kept.
-- 5. A completion row must carry the work order's school and asset, and a
--    correction may supersede only a completion of the same work order, once.
-- 6. assets: moving status from an out-of-service value to an in-service one
--    (available, assigned, in_use, in_storage: the vocabulary the backend
--    writes) is refused while an open work order for the asset has no
--    completion for its current version.
--
-- RLS stays enabled on both tables; the existing deny-direct policies are
-- unchanged and no client grant is added. Static statements only.
--
-- Reverse script (manual, owner-run; completions recorded after this migration
-- keep their new columns' data only until the drop):
--   DROP TRIGGER IF EXISTS assets_return_to_service_requires_acceptance ON public.assets;
--   DROP FUNCTION IF EXISTS public.assets_return_to_service_requires_acceptance();
--   DROP TRIGGER IF EXISTS maintenance_completions_binding_guard ON public.maintenance_completions;
--   DROP FUNCTION IF EXISTS public.maintenance_completions_binding_guard();
--   DROP INDEX IF EXISTS public.maintenance_completions_supersedes_key;
--   DROP INDEX IF EXISTS public.idx_maintenance_requests_asset;
--   ALTER TABLE public.maintenance_completions
--     DROP CONSTRAINT IF EXISTS maintenance_completions_request_scope_fkey,
--     DROP CONSTRAINT IF EXISTS maintenance_completions_asset_scope_fkey,
--     DROP COLUMN IF EXISTS findings_detail, DROP COLUMN IF EXISTS performed_timezone,
--     DROP COLUMN IF EXISTS performed_local_time, DROP COLUMN IF EXISTS performed_local_date,
--     DROP COLUMN IF EXISTS asset_id, DROP COLUMN IF EXISTS organization_id;
--   ALTER TABLE public.maintenance_requests
--     DROP CONSTRAINT IF EXISTS maintenance_requests_asset_scope_fkey,
--     DROP CONSTRAINT IF EXISTS maintenance_requests_asset_needs_school_check,
--     DROP CONSTRAINT IF EXISTS maintenance_requests_id_scope_key,
--     DROP COLUMN IF EXISTS asset_id;
--   ALTER TABLE public.assets DROP CONSTRAINT IF EXISTS assets_id_scope_key;

-- 1. Scope keys for composite foreign keys.
ALTER TABLE public.assets
  ADD CONSTRAINT assets_id_scope_key UNIQUE (id, tenant_id, organization_id);

ALTER TABLE public.maintenance_requests
  ADD CONSTRAINT maintenance_requests_id_scope_key
    UNIQUE (id, tenant_id, organization_id);

-- 2. The asset a work order is for.
ALTER TABLE public.maintenance_requests
  ADD COLUMN IF NOT EXISTS asset_id UUID;

ALTER TABLE public.maintenance_requests
  ADD CONSTRAINT maintenance_requests_asset_needs_school_check
    CHECK (asset_id IS NULL OR organization_id IS NOT NULL);

ALTER TABLE public.maintenance_requests
  ADD CONSTRAINT maintenance_requests_asset_scope_fkey
    FOREIGN KEY (asset_id, tenant_id, organization_id)
    REFERENCES public.assets (id, tenant_id, organization_id)
    ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_maintenance_requests_asset
  ON public.maintenance_requests (tenant_id, organization_id, asset_id, status);

-- 3. School leaf on every completion.
ALTER TABLE public.maintenance_completions
  ADD COLUMN IF NOT EXISTS organization_id UUID;

ALTER TABLE public.maintenance_completions
  DISABLE TRIGGER maintenance_completions_no_update_delete;

UPDATE public.maintenance_completions c
   SET organization_id = r.organization_id
  FROM public.maintenance_requests r
 WHERE c.organization_id IS NULL
   AND r.id = c.maintenance_request_id
   AND r.tenant_id = c.tenant_id;

ALTER TABLE public.maintenance_completions
  ENABLE TRIGGER maintenance_completions_no_update_delete;

ALTER TABLE public.maintenance_completions
  ALTER COLUMN organization_id SET NOT NULL;

ALTER TABLE public.maintenance_completions
  ADD CONSTRAINT maintenance_completions_request_scope_fkey
    FOREIGN KEY (maintenance_request_id, tenant_id, organization_id)
    REFERENCES public.maintenance_requests (id, tenant_id, organization_id)
    ON DELETE RESTRICT;

-- 4. Asset binding, school-local instant and structured findings.
ALTER TABLE public.maintenance_completions
  ADD COLUMN IF NOT EXISTS asset_id UUID,
  ADD COLUMN IF NOT EXISTS performed_local_date DATE,
  ADD COLUMN IF NOT EXISTS performed_local_time TEXT,
  ADD COLUMN IF NOT EXISTS performed_timezone TEXT,
  ADD COLUMN IF NOT EXISTS findings_detail JSONB;

ALTER TABLE public.maintenance_completions
  ADD CONSTRAINT maintenance_completions_asset_scope_fkey
    FOREIGN KEY (asset_id, tenant_id, organization_id)
    REFERENCES public.assets (id, tenant_id, organization_id)
    ON DELETE RESTRICT;

ALTER TABLE public.maintenance_completions
  ADD CONSTRAINT maintenance_completions_local_time_check
    CHECK (performed_local_time IS NULL
           OR performed_local_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$');

ALTER TABLE public.maintenance_completions
  ADD CONSTRAINT maintenance_completions_local_instant_check
    CHECK ((performed_local_date IS NULL) = (performed_local_time IS NULL)
           AND (performed_local_date IS NULL) = (performed_timezone IS NULL));

ALTER TABLE public.maintenance_completions
  ADD CONSTRAINT maintenance_completions_findings_detail_check
    CHECK (findings_detail IS NULL OR jsonb_typeof(findings_detail) = 'object');

ALTER TABLE public.maintenance_completions
  ADD CONSTRAINT maintenance_completions_not_self_superseding_check
    CHECK (supersedes_completion_id IS NULL OR supersedes_completion_id <> id);

-- A completion is superseded at most once, so the correction chain is linear.
CREATE UNIQUE INDEX IF NOT EXISTS maintenance_completions_supersedes_key
  ON public.maintenance_completions (supersedes_completion_id)
  WHERE supersedes_completion_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_maintenance_completions_scope
  ON public.maintenance_completions (tenant_id, organization_id, maintenance_request_id, created_at);

-- 5. Binding guard on insert.
CREATE OR REPLACE FUNCTION public.maintenance_completions_binding_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  req_org UUID;
  req_asset UUID;
  prev_tenant UUID;
  prev_org UUID;
  prev_request UUID;
BEGIN
  SELECT r.organization_id, r.asset_id INTO req_org, req_asset
    FROM public.maintenance_requests r
   WHERE r.id = NEW.maintenance_request_id AND r.tenant_id = NEW.tenant_id;
  IF NOT FOUND OR req_org IS DISTINCT FROM NEW.organization_id THEN
    RAISE EXCEPTION 'MAINTENANCE.COMPLETION.BINDING: the completion must carry its work order''s tenant and school'
      USING ERRCODE = 'check_violation';
  END IF;
  IF req_asset IS DISTINCT FROM NEW.asset_id THEN
    RAISE EXCEPTION 'MAINTENANCE.COMPLETION.BINDING: the completion must bind the work order''s exact asset'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.supersedes_completion_id IS NOT NULL THEN
    SELECT p.tenant_id, p.organization_id, p.maintenance_request_id
      INTO prev_tenant, prev_org, prev_request
      FROM public.maintenance_completions p
     WHERE p.id = NEW.supersedes_completion_id;
    IF NOT FOUND OR prev_tenant IS DISTINCT FROM NEW.tenant_id
       OR prev_org IS DISTINCT FROM NEW.organization_id
       OR prev_request IS DISTINCT FROM NEW.maintenance_request_id THEN
      RAISE EXCEPTION 'MAINTENANCE.COMPLETION.BINDING: a correction supersedes only a completion of the same work order'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS maintenance_completions_binding_guard ON public.maintenance_completions;
CREATE TRIGGER maintenance_completions_binding_guard
  BEFORE INSERT ON public.maintenance_completions
  FOR EACH ROW EXECUTE FUNCTION public.maintenance_completions_binding_guard();

-- 6. Return to service requires current acceptance.
CREATE OR REPLACE FUNCTION public.assets_return_to_service_requires_acceptance()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status IN ('available', 'assigned', 'in_use', 'in_storage')
     AND (OLD.status IS NULL
          OR OLD.status NOT IN ('available', 'assigned', 'in_use', 'in_storage'))
     AND EXISTS (
       SELECT 1 FROM public.maintenance_requests r
        WHERE r.tenant_id = NEW.tenant_id
          AND r.organization_id = NEW.organization_id
          AND r.asset_id = NEW.id
          AND r.status NOT IN ('completed', 'cancelled')
          AND NOT EXISTS (
            SELECT 1 FROM public.maintenance_completions c
             WHERE c.tenant_id = r.tenant_id
               AND c.organization_id = r.organization_id
               AND c.maintenance_request_id = r.id
               AND c.work_order_version = r.work_order_version
          )
     ) THEN
    RAISE EXCEPTION 'MAINTENANCE.RETURN_TO_SERVICE.ACCEPTANCE_MISSING: the asset has an open work order with no accepted completion for its current version'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS assets_return_to_service_requires_acceptance ON public.assets;
CREATE TRIGGER assets_return_to_service_requires_acceptance
  BEFORE UPDATE OF status ON public.assets
  FOR EACH ROW EXECUTE FUNCTION public.assets_return_to_service_requires_acceptance();

-- RLS stays on (re-asserted; the deny-direct policies are unchanged).
ALTER TABLE public.maintenance_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_completions ENABLE ROW LEVEL SECURITY;
