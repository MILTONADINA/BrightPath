# BM-079: proposed backfill of `grades.organization_id`

Status: PROPOSAL for review. It is not a migration and nothing has been run.
The writers are fixed separately, so no new NULL row is created by them.

## Rule

For each `grades` row with `organization_id IS NULL`:

- **section school**: the school of the row's class section, from its class, else
  from its program (the same relation as `resolveGradeRowOrganization`);
- **assessment school**: `assessments.organization_id` of the row's assessment.

| Case | Section school | Assessment school       | Action                 |
| ---- | -------------- | ----------------------- | ---------------------- |
| A    | set            | NULL or the same school | set the section school |
| B    | set            | set, a different school | leave NULL, list       |
| C    | none           | set                     | set assessment school  |
| D    | none           | NULL                    | leave NULL, list       |

Soft-deleted and withdrawn rows are included: their history is retained, and a
NULL school hides it from the same school-scoped reads.

## The candidate set

Every query below starts with this common table expression.

```sql
WITH candidate AS (
  SELECT g.id,
         g.tenant_id,
         COALESCE(c.organization_id, p.organization_id) AS section_school,
         a.organization_id AS assessment_school
    FROM public.grades g
    LEFT JOIN public.class_sections s
      ON s.id = g.class_section_id AND s.tenant_id = g.tenant_id
    LEFT JOIN public.classes c
      ON c.id = s.class_id AND c.tenant_id = s.tenant_id
    LEFT JOIN public.programs p
      ON p.id = s.program_id AND p.tenant_id = s.tenant_id
    LEFT JOIN public.assessments a
      ON a.id = g.assessment_id AND a.tenant_id = g.tenant_id
   WHERE g.organization_id IS NULL
)
```

## Counts (read-only, one per case)

Append one of these to the expression above.

```sql
-- A: will be set from the section
SELECT count(*) FROM candidate
 WHERE section_school IS NOT NULL
   AND (assessment_school IS NULL OR assessment_school = section_school);

-- B: conflict, stays NULL
SELECT count(*) FROM candidate
 WHERE section_school IS NOT NULL
   AND assessment_school IS NOT NULL
   AND assessment_school <> section_school;

-- C: will be set from the assessment
SELECT count(*) FROM candidate
 WHERE section_school IS NULL AND assessment_school IS NOT NULL;

-- D: no source, stays NULL
SELECT count(*) FROM candidate
 WHERE section_school IS NULL AND assessment_school IS NULL;
```

The four counts must add up to
`SELECT count(*) FROM public.grades WHERE organization_id IS NULL;`.

## The update (cases A and C only)

```sql
WITH candidate AS (
  -- the expression above, unchanged
)
UPDATE public.grades g
   SET organization_id = COALESCE(k.section_school, k.assessment_school)
  FROM candidate k
 WHERE g.id = k.id
   AND g.tenant_id = k.tenant_id
   AND g.organization_id IS NULL
   AND COALESCE(k.section_school, k.assessment_school) IS NOT NULL
   AND (k.section_school IS NULL
        OR k.assessment_school IS NULL
        OR k.section_school = k.assessment_school);
```

It sets no other column. It is safe to run again, since it only reads NULL rows.

## What "list" means

Nothing is written to a new table. After the update, the rows left NULL are
exactly cases B and D, and the operator reads them with the expression above and:

```sql
SELECT id, tenant_id, section_school, assessment_school,
       CASE WHEN section_school IS NULL THEN 'D: no source'
            ELSE 'B: section and assessment differ' END AS reason
  FROM candidate
 ORDER BY tenant_id, id;
```

The result holds row, tenant and school identifiers only: no learner name, mark
or remark.

## What the reviewer should check

- **Triggers.** `grades_withdrawal_lock_guard` (before update) does not list
  `organization_id`, so a withdrawn row accepts it while `deleted_at` stays set.
  `grades_max_marks_exact_dual_write` returns the row unchanged when `max_marks`
  is unchanged. The maximum-marks and realtime triggers do not fire for this
  column. This was read from the migrations, not executed.
- **Foreign key.** `(organization_id, tenant_id)` must exist in `organizations`;
  both sources are joined within the row's tenant.
- **Locking.** One statement over every NULL row. Batch it if the count is large.
- **Difference from `20261123190000`.** That step ignored programs and, when the
  two sources disagreed, took the class. This one lists disagreements. It does
  not re-examine rows that step already filled.
- **Reversal.** Record the ids the update touches (`RETURNING g.id`) if they may
  need to be set back to NULL; the column alone cannot tell them apart later.
