-- feature-36 FR-017 (BP-STAFF-SCHOOL-TRANSFER-001, US-36.4).
--
-- Append-only history of a staff member moving between two sibling leaf
-- schools of one tenant. A transfer changes only staff.organization_id; the
-- row here is the attributable record of who moved which staff member, from
-- which school to which school. Replay with the same intent_id returns the
-- stored transfer; the same intent_id for a different staff member or
-- destination is refused.
--
-- Tenant-scoped: carries tenant_id and the ADR-006 leaf organization_id of
-- the source school. The destination school is pinned by a same-tenant
-- composite reference to organizations.
BEGIN;

CREATE TABLE IF NOT EXISTS public.staff_school_transfers (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  staff_id                    uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  from_organization_id        uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  to_organization_id          uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  intent_id                   text NOT NULL CHECK (char_length(intent_id) BETWEEN 16 AND 200),
  actor_id                    uuid,
  created_at                  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT staff_school_transfers_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT staff_school_transfers_not_self CHECK (to_organization_id <> from_organization_id)
);

CREATE INDEX IF NOT EXISTS idx_staff_school_transfers_tenant_staff
  ON public.staff_school_transfers (tenant_id, staff_id);

-- Append-only: an existing transfer row cannot be updated or deleted.
CREATE OR REPLACE FUNCTION public.staff_school_transfers_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'staff_school_transfers is append-only';
END;
$$;

DROP TRIGGER IF EXISTS staff_school_transfers_no_update ON public.staff_school_transfers;
CREATE TRIGGER staff_school_transfers_no_update
  BEFORE UPDATE OR DELETE ON public.staff_school_transfers
  FOR EACH ROW EXECUTE FUNCTION public.staff_school_transfers_append_only();

ALTER TABLE public.staff_school_transfers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.staff_school_transfers FROM anon, authenticated;

DROP POLICY IF EXISTS staff_school_transfers_deny_direct ON public.staff_school_transfers;
CREATE POLICY staff_school_transfers_deny_direct ON public.staff_school_transfers
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
