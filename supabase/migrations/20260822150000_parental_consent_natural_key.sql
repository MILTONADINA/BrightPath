-- INV-CONC-001: one durable decision row per parental-consent natural key.
-- Keep the most recently updated decision before installing the arbiter.
WITH ranked AS (
  SELECT id,
         row_number() OVER (
           PARTITION BY tenant_id, parent_id, student_id, consent_type
           ORDER BY updated_at DESC NULLS LAST,
                    created_at DESC NULLS LAST,
                    id DESC
         ) AS duplicate_rank
  FROM public.parental_consents
  WHERE parent_id IS NOT NULL
)
DELETE FROM public.parental_consents AS consent
USING ranked
WHERE consent.id = ranked.id
  AND ranked.duplicate_rank > 1;

CREATE UNIQUE INDEX IF NOT EXISTS
  uq_parental_consents_tenant_parent_student_type
ON public.parental_consents
  (tenant_id, parent_id, student_id, consent_type)
WHERE parent_id IS NOT NULL;
