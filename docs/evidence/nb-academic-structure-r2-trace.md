# Academic structure round 2: programmes (J084), period version (J094), 2026-12-22

Owner decision: "use the academic-programmes record for programme identity". Contract: `features/feature-02-academic-structure.md`, STRUCT-PROG-001..005 and STRUCT-TERM-003.

## Readers of programmes

Inside this job's folders:

- `backend/src/institution-rules/institution-rules-programme.helper.ts` (`assertUniversityProgrammeInLeaf`, used by the curriculum-rule routes): the only reader of `academic_programs` that existed. It reads identity only; it now also answers 404 while every published version is still to take effect.
- `backend/src/institution-rules/academic-programme-read.helper.ts`: the new programme list and lookup; content comes from the version in force.
- `backend/src/grades/grades-academic-reports-program.helper.ts` reads `programs`, a different table. Not changed.

Outside this job's folders, still reading the `academic_programs` row (which keeps the values of the first publication):

- `backend/src/university/university-dashboard.service.ts:43` (count)
- `backend/src/university/university-dean-dashboard.helper.ts:110` (count)
- `backend/src/university/university-dvc-dashboard.helper.ts:136` (name)
- `backend/src/university/university-leader-scope.helper.ts:163`
- `backend/src/university/university-department-delete.helper.ts:58` (refuses to delete a department that has programmes; reachable now that programmes can be written)

## Change needed in the tertiary programme-version writer (owner of `backend/src/university`)

The column, its foreign key and the lookup exist. Earlier rows keep `NULL`.

1. `backend/src/university/dto/tertiary-programme-draft.dto.ts`, after `organization_id` (line 36): add `@ApiProperty({ format: 'uuid' }) @IsUUID() academic_program_id!: string;`.
2. `backend/src/university/university-programme-draft.service.ts`, after the school check (ends line 104): call
   `await requireOfferableProgramme(tx, { tenantId, organizationId: dto.organization_id, programmeId: dto.academic_program_id });`
   from `../institution-rules/academic-programme-read.helper`.
3. Same file, the replay comparison (lines 76-79): also compare `prior.academic_program_id !== dto.academic_program_id`, so a reused `intent_id` cannot change the programme. A replay of an intent stored before this change has `NULL` and needs `prior.academic_program_id !== null &&` in front.
4. Same file, the `create` data (lines 140-153): add `academic_program_id: dto.academic_program_id,`.
5. Portal (owner of `apps/portal`): `src/pages/tertiary/staff/ProgrammeDraftForm.tsx` and `src/lib/api/tertiary-staff.ts` must send `academic_program_id`, chosen from `GET /api/v1/university/programmes`.

Not decided here: whether one `programme_key` may name two programme records across its versions.

## Reconciliation for the owner: programme versions with no programme record

Nothing is mapped or rewritten. This query counts them; it has been run only against the in-process test database, never a real one. It needs migration `20261223210001` (before it, every version counts).

```sql
SELECT tenant_id, organization_id,
       count(*)::int AS versions_without_programme,
       count(DISTINCT programme_key)::int AS programme_keys
FROM public.tertiary_programme_versions
WHERE academic_program_id IS NULL
GROUP BY tenant_id, organization_id
ORDER BY tenant_id, organization_id;
```

## Why the period publish step is not built (J094)

The writer is `backend/src/university/university-academic-period.service.ts`: it creates the row at line 130 and audits it as published at line 157, with one actor. Its own readers treat that row as in force at once (`university-registration-period-window.helper.ts:110` and `:199`, `university-offering-publication.helper.ts:94`, `university-offering-browse.service.ts:89`). A publication record kept outside that module would be honoured only by the course-enrolment reader, so two parts of the product would disagree on which period is in force.

The change for that module's owner: an append-only publication row per period version (publisher different from `actor_id`, named by the school for a family `academic_period`, refused by default), and every reader above selecting published versions once the school has published one for that period key. `backend/src/grades/grades-enrollments-period.helper.ts` then needs the same predicate.
