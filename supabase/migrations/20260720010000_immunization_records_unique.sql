-- R69: at most one immunization record per
-- (tenant_id, student_id, vaccine_name, dose_number, administration_date).
--
-- immunizations.service.create previously did a plain findFirst→create with no
-- @@unique backstop, so a concurrent double-submit (nurse double-click / offline
-- replay) let both requests miss the read and both INSERT a duplicate vaccination
-- row, inflating immunization-coverage stats and duplicating the medical record.
-- The service now serializes the read-then-create with a tx-scoped advisory
-- lock; this unique index is the durable DB backstop that closes the residual
-- cross-connection/instance TOCTOU and blocks any future duplicate.
--
-- dose_number is nullable and Postgres treats NULLs as DISTINCT in a plain
-- unique index, so COALESCE(dose_number, -1) makes two null-dose rows for the
-- same natural key collide.

-- 1. Collapse existing duplicates, keeping the earliest-created row per key.
DELETE FROM public.immunization_records t
USING (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY tenant_id, student_id, vaccine_name,
                        COALESCE(dose_number, -1), administration_date
           ORDER BY created_at ASC, id ASC
         ) AS rn
  FROM public.immunization_records
) d
WHERE t.id = d.id
  AND d.rn > 1;

-- 2. Enforce uniqueness on the natural key.
CREATE UNIQUE INDEX IF NOT EXISTS ux_immunization_records_natural_key
  ON public.immunization_records
     (tenant_id, student_id, vaccine_name, COALESCE(dose_number, -1), administration_date);
