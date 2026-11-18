-- FR-011 (INV-CONC-002, INV-CONC-008, INV-CONC-014): every legacy clinic-visit
-- write (create, update, delete) binds its client intent id to one effect digest
-- in an append-only ledger. The clinic_visits row is mutable, so the intent cannot
-- live on it: an update or delete would overwrite the create's intent. A replayed
-- intent matches only the same operation, actor, school and content; a reused
-- intent for a different write conflicts. Rows are written in the same transaction
-- as the visit write, so a visit never changes without its ledger entry.
BEGIN;

CREATE TABLE IF NOT EXISTS public.clinic_visit_intents (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  visit_id         uuid NOT NULL REFERENCES public.clinic_visits(id) ON DELETE CASCADE,
  operation        varchar(16) NOT NULL CHECK (operation IN ('create', 'update', 'delete')),
  actor_id         uuid NOT NULL,
  intent_id        uuid NOT NULL,
  effect_digest    char(64) NOT NULL CHECK (effect_digest ~ '^[0-9a-f]{64}$'),
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clinic_visit_intents_tenant_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT clinic_visit_intents_org_tenant_fk
    FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_clinic_visit_intents_visit
  ON public.clinic_visit_intents (tenant_id, visit_id);

-- The ledger is attributable history: an intent is never edited or removed.
CREATE OR REPLACE FUNCTION public.clinic_visit_intents_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'clinic visit intents are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS clinic_visit_intents_immutable ON public.clinic_visit_intents;
CREATE TRIGGER clinic_visit_intents_immutable
  BEFORE UPDATE OR DELETE ON public.clinic_visit_intents
  FOR EACH ROW EXECUTE FUNCTION public.clinic_visit_intents_immutable();

ALTER TABLE public.clinic_visit_intents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS clinic_visit_intents_deny_direct ON public.clinic_visit_intents;
CREATE POLICY clinic_visit_intents_deny_direct ON public.clinic_visit_intents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
