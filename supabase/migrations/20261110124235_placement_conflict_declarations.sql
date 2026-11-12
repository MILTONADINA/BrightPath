-- FR-003 (feature-92-tvet-placement): declared conflicts of interest for a placement.
--
-- The approval authority check excludes the proposer, the learner's own
-- account and the site supervisor, and any actor with a recorded declaration
-- for the placement. Declarations are an append-only fact table:
--
-- * one row per declared actor per placement (UNIQUE tenant+placement+actor);
--   a retried intent (UNIQUE tenant+placement+intent) returns the stored row;
-- * tenant_id and the ADR-006 leaf organization_id are set by the server from
--   the placement's learner at write time, never from the client;
-- * UPDATE and DELETE are blocked for every role, service_role included.

BEGIN;

CREATE TABLE IF NOT EXISTS public.placement_conflict_declarations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  placement_id uuid NOT NULL REFERENCES public.industry_attachments(id) ON DELETE RESTRICT,
  declared_actor_id uuid NOT NULL,
  declared_by uuid NOT NULL,
  intent_id varchar(128) NOT NULL,
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_conflict_declarations_actor_key UNIQUE (tenant_id, placement_id, declared_actor_id),
  CONSTRAINT placement_conflict_declarations_intent_key UNIQUE (tenant_id, placement_id, intent_id)
);

CREATE INDEX IF NOT EXISTS placement_conflict_declarations_placement_idx
  ON public.placement_conflict_declarations (tenant_id, placement_id);

ALTER TABLE public.placement_conflict_declarations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "placement_conflict_declarations_select_tenant" ON public.placement_conflict_declarations;
CREATE POLICY "placement_conflict_declarations_select_tenant" ON public.placement_conflict_declarations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "placement_conflict_declarations_insert_tenant" ON public.placement_conflict_declarations;
CREATE POLICY "placement_conflict_declarations_insert_tenant" ON public.placement_conflict_declarations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE OR REPLACE FUNCTION public.placement_conflict_declarations_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'placement_conflict_declarations is append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS placement_conflict_declarations_append_only ON public.placement_conflict_declarations;
CREATE TRIGGER placement_conflict_declarations_append_only
  BEFORE UPDATE OR DELETE ON public.placement_conflict_declarations
  FOR EACH ROW EXECUTE FUNCTION public.placement_conflict_declarations_append_only();

COMMIT;
