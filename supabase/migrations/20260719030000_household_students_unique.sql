-- Enforce "one active link per (tenant, household, student)" on
-- public.household_students. MiscHouseholdStudentsService.linkStudent dedups via
-- a non-locking findFirst on (tenant_id, household_id, student_id) WHERE
-- deleted_at IS NULL, then create — NON-atomic, so two concurrent link POSTs
-- both read null and both INSERT a duplicate active row. There is no DB
-- constraint backing the natural key. A partial unique index (scoped to
-- non-deleted rows, since links are soft-deleted via deleted_at) enforces it;
-- the loser of the race then hits P2002 and returns the winner's row
-- idempotently (see linkStudent).
--
-- Dedup existing duplicates first: keep the earliest-created active link per
-- (tenant_id, household_id, student_id), soft-delete the rest.
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY tenant_id, household_id, student_id
      ORDER BY created_at ASC, id ASC
    ) AS rn
  FROM public.household_students
  WHERE deleted_at IS NULL
)
UPDATE public.household_students hs
SET deleted_at = now()
FROM ranked
WHERE hs.id = ranked.id
  AND ranked.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS household_students_active_unique
  ON public.household_students (tenant_id, household_id, student_id)
  WHERE deleted_at IS NULL;
