-- FR-014 (BP-BLUEPRINT-0749..0756, feature 59): every asset, stock item and
-- work-order query predicates tenant AND the school leaf (organization_id),
-- because Prisma runs as service_role and bypasses RLS.
--
-- 1. maintenance_requests gains organization_id (nullable FK). It is backfilled
--    only where the school is unambiguous: the reporter's own school, else the
--    tenant's single leaf school. A row left NULL has no known school and is
--    visible only to a tenant-wide grant, never to a school-scoped actor.
-- 2. inventory_items.organization_id becomes NOT NULL. NULLs are backfilled
--    only for tenants with exactly one leaf school. If any NULL remains the
--    migration stops with the count and the remediation; nothing is guessed,
--    merged or deleted. (Runbook: PR-NOTES.md.)

ALTER TABLE public.maintenance_requests
  ADD COLUMN IF NOT EXISTS organization_id UUID
    REFERENCES public.organizations(id);

UPDATE public.maintenance_requests m
   SET organization_id = o.id
  FROM public.profiles p
  JOIN public.organizations o
    ON o.id = COALESCE(p.organization_id, p.school_id)
 WHERE m.organization_id IS NULL
   AND m.reported_by = p.id
   AND p.tenant_id = m.tenant_id
   AND o.tenant_id = m.tenant_id;

WITH single_leaf AS (
  SELECT o.tenant_id, (array_agg(o.id))[1] AS organization_id
    FROM public.organizations o
   WHERE o.is_active IS NOT FALSE
     AND NOT EXISTS (
       SELECT 1 FROM public.organizations c
        WHERE c.parent_organization_id = o.id AND c.tenant_id = o.tenant_id
     )
   GROUP BY o.tenant_id
  HAVING count(*) = 1
)
UPDATE public.maintenance_requests m
   SET organization_id = s.organization_id
  FROM single_leaf s
 WHERE m.organization_id IS NULL AND m.tenant_id = s.tenant_id;

CREATE INDEX IF NOT EXISTS idx_maintenance_requests_tenant_org
  ON public.maintenance_requests (tenant_id, organization_id);

WITH single_leaf AS (
  SELECT o.tenant_id, (array_agg(o.id))[1] AS organization_id
    FROM public.organizations o
   WHERE o.is_active IS NOT FALSE
     AND NOT EXISTS (
       SELECT 1 FROM public.organizations c
        WHERE c.parent_organization_id = o.id AND c.tenant_id = o.tenant_id
     )
   GROUP BY o.tenant_id
  HAVING count(*) = 1
)
UPDATE public.inventory_items i
   SET organization_id = s.organization_id
  FROM single_leaf s
 WHERE i.organization_id IS NULL AND i.tenant_id = s.tenant_id;

DO $$
DECLARE
  unscoped bigint;
BEGIN
  SELECT count(*) INTO unscoped
    FROM public.inventory_items WHERE organization_id IS NULL;
  IF unscoped > 0 THEN
    RAISE EXCEPTION
      'ASSET.INVENTORY.SCHOOL_UNKNOWN: % inventory_items rows have no school (organization_id) and their tenant has more than one leaf school. Assign each row to its owning school (UPDATE public.inventory_items SET organization_id = <school id> WHERE id = <item id>) and re-run this migration. Nothing was changed.',
      unscoped
      USING ERRCODE = 'check_violation';
  END IF;
END
$$;

ALTER TABLE public.inventory_items ALTER COLUMN organization_id SET NOT NULL;
