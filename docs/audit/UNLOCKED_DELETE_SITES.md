# Unlocked count-then-delete: the cascade-race class

Detector: `brightpath-no-unlocked-count-then-cascade-delete` in
`.claude/semgrep/brightpath-invariants.yml`.

## The defect

A `count()` guard followed by a `deleteMany()` on the same client, outside a
transaction, is a read-modify-write race whenever the child FK is ON DELETE
CASCADE. A child committed between the two statements is not counted and the
delete then cascade-erases it. Both requests report success; nothing is logged.

## Fix

`deleteParentWithLockedGuard` (`backend/src/common/locked-parent-delete.helper.ts`)
opens one transaction, takes `SELECT ... FOR UPDATE` on the tenant-owned parent,
404s if the row is gone or foreign, then runs the guard and the delete inside it.
PostgreSQL takes a key-share lock on the parent for an FK insert, so `FOR UPDATE`
forces a concurrent writer to be observed rather than missed.

## Verify the FK against the LIVE database, not schema.prisma

**42 migrations are unapplied** (the applied ledger stops at `20260726140338`),
so `schema.prisma` describes the DESIRED state. A declared `Restrict` may still
be `Cascade` in production. This bit twice:

- `tvet-competency` was classified justified-Restrict from the schema; a reviewer
  queried `pg_constraint` and found `competency_assessments_unit_id_fkey` is
  still `ON DELETE CASCADE`, because `20260816120000_w006` is unapplied.
- `alumni_contributions.alumni_id` has the same provenance and the same gap.
- The backup cascade guard lost `assignment_submissions` for the same reason,
  which would have let a restore erase students' submitted coursework.

Both delete sites are now locked, and the backup guard asserts a SUPERSET of the
schema-derived closure rather than equality.

## Closed

| Site | How |
|---|---|
| assessments (teacher route + 2 siblings) | `deleteAssessmentWithoutGrades` |
| lab equipment | `deleteParentWithLockedGuard` |
| academic years / terms / grade levels | `lockAcademicParent` + serializable tx |
| activities (participation + sessions) | extracted `activities-delete.helper.ts` |
| asset categories | `deleteParentWithLockedGuard` |
| boarding rooms, departments, jss clubs | `deleteParentWithLockedGuard` |
| transport fleet + routes | `transport-delete.helper.ts` |
| tvet competency units | `deleteParentWithLockedGuard` |
| alumni records | `deleteParentWithLockedGuard` |

## Remaining matches: 2 (both benign)

`tvet-industry.service.ts:176` and `tvet-trades.service.ts:171` count
`attachment_placements`, whose FK is `onDelete: NoAction` — the database refuses
the parent delete, so there is no cascade to race. Both carry a `// justified:`
comment; semgrep cannot reliably match comments, so they remain in the baseline
of 39 rather than being excluded. Any NEW site pushes the count to 40 and fails
the ratchet.

## Detector precision

The first version of this rule matched `await $GUARD(...) ... deleteMany(...)`
and fired 38 times, of which only 6 were real — an ~80% false-positive rate that
had briefly pushed the ratchet baseline to 75. It now requires both statements on
`this.prisma` in one body, which is the shape that is actually racy: a count on
`tx` is already inside a transaction.
