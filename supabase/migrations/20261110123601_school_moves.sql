-- feature-36 FR-015 (BP-SCHOOL-MOVE-001, US-36.4).
--
-- Append-only history of leaf-school reparenting within one tenant. A move
-- changes only organizations.parent_organization_id of the leaf; the school
-- profile, its id and its one-profile-per-leaf pairing are untouched, so the
-- move row is the attributable record of who moved which leaf, from which
-- group, to which group. Replay with the same intent_id returns the stored
-- move; the same intent_id for a different leaf or destination is refused.
--
-- Tenant-scoped: carries tenant_id and the ADR-006 leaf organization_id.
BEGIN;

CREATE TABLE IF NOT EXISTS public.school_moves (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id             uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  from_parent_organization_id uuid REFERENCES public.organizations(id) ON DELETE RESTRICT,
  to_parent_organization_id   uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  intent_id                   text NOT NULL CHECK (char_length(intent_id) BETWEEN 16 AND 200),
  actor_id                    uuid,
  created_at                  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT school_moves_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT school_moves_not_self CHECK (to_parent_organization_id <> organization_id)
);

CREATE INDEX IF NOT EXISTS idx_school_moves_tenant_org
  ON public.school_moves (tenant_id, organization_id);

-- Append-only: an existing move row cannot be updated or deleted.
CREATE OR REPLACE FUNCTION public.school_moves_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'school_moves is append-only';
END;
$$;

DROP TRIGGER IF EXISTS school_moves_no_update ON public.school_moves;
CREATE TRIGGER school_moves_no_update
  BEFORE UPDATE OR DELETE ON public.school_moves
  FOR EACH ROW EXECUTE FUNCTION public.school_moves_append_only();

ALTER TABLE public.school_moves ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.school_moves FROM anon, authenticated;

DROP POLICY IF EXISTS school_moves_deny_direct ON public.school_moves;
CREATE POLICY school_moves_deny_direct ON public.school_moves
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
