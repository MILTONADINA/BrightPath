BEGIN;

-- Preserve corrupt legacy rows for operator review without leaving either
-- tenant able to read the mismatched relation through application queries.
CREATE TABLE IF NOT EXISTS public.lab_maintenance_tenant_quarantine (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  equipment_tenant_id uuid NOT NULL,
  maintenance_id uuid NOT NULL,
  original_row jsonb NOT NULL,
  reason text NOT NULL,
  quarantined_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.lab_maintenance_tenant_quarantine ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.lab_maintenance_tenant_quarantine FROM anon, authenticated;

INSERT INTO public.lab_maintenance_tenant_quarantine
  (tenant_id, equipment_tenant_id, maintenance_id, original_row, reason)
SELECT m.tenant_id, e.tenant_id, m.id, to_jsonb(m),
       'maintenance/equipment tenant mismatch'
  FROM public.lab_maintenance m
  JOIN public.lab_equipment e ON e.id = m.equipment_id
 WHERE m.tenant_id <> e.tenant_id
ON CONFLICT DO NOTHING;

DELETE FROM public.lab_maintenance m
 USING public.lab_equipment e
 WHERE e.id = m.equipment_id
   AND m.tenant_id <> e.tenant_id;

CREATE UNIQUE INDEX IF NOT EXISTS lab_equipment_id_tenant_key
  ON public.lab_equipment (id, tenant_id);

ALTER TABLE public.lab_maintenance
  DROP CONSTRAINT IF EXISTS lab_maintenance_equipment_tenant_fkey;
ALTER TABLE public.lab_maintenance
  ADD CONSTRAINT lab_maintenance_equipment_tenant_fkey
  FOREIGN KEY (equipment_id, tenant_id)
  REFERENCES public.lab_equipment (id, tenant_id)
  ON DELETE CASCADE
  NOT VALID;
ALTER TABLE public.lab_maintenance
  VALIDATE CONSTRAINT lab_maintenance_equipment_tenant_fkey;

COMMIT;
