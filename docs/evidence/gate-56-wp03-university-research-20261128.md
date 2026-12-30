# Gate [56] WP-03: university research response schemas (2026-11-28)

Package WP-03 of `docs/evidence/gate-56-response-schema-plan-20261127.md`:
the 30 `university-research-*` operations that gate [56]
(`scripts/check-openapi-response-schemas.mjs`, INV-CONTRACT-023) counted as
missing a concrete 2xx schema. Done the WP-01 way. This is local package
evidence only. It is not graph admission or release evidence, and gate [56]
still fails until the other packages land.

## Result

| Measure (local export, placeholder env) | Before | After |
|---|---|---|
| Operations scanned | 3181 | 3181 |
| Responses without a concrete schema | 1844 | 1815 |
| Gate [56] growth (`debt grew by`) | 483 | 454 |

- 29 operations fixed. All 29 closed fingerprints are
  `/api/v1/university/research/*`, and no new fingerprint appeared.
- A JSON comparison of the two exports shows 29 changed operations. In each
  one only a `responses.200` or `responses.201` changed, and no description
  changed. There are 30 new component schemas (`UniversityResearch*View`).
  No existing schema, other path or top-level key changed.
- `backend/openapi.json` was restored from `HEAD` afterwards. Integration
  regenerates the export and clients.

## Left alone (status, not schema)

- `POST /api/v1/university/research/{id}/ethics-approvals/{approvalId}/revoke`
  (`UniversityResearchEthicsController.revokeApproval`) documents and sends
  Nest's default 201. The plan lists it as a candidate 201-on-transition.
  `applyEthicsTransition` changes the existing approval with `updateMany`, and
  the transition creates no resource. Changing the status is an owner
  decision, so the route keeps its description-only 201.

## Shapes

- Calendar, progress, reminder and data-grant writes return the stored Prisma
  row with no `select` and no mapper, so their DTOs list every scalar column
  of the model, `tenant_id` and `intent_digest` included. The interval
  `start_day`/`end_day` columns are `@db.Date`, but they leave as JS `Date`s,
  so they serialize as ISO date-times (UTC midnight) and are declared
  `date-time`.
- The other routes use their mappers: `draftView`, `issueDraftCapability`
  (epoch-ms `expiresAt`), `approvalView`, `publicationView`,
  `supervisorAssignmentView`, `examinerAppointmentView` (nested
  `minimisedExaminerView`), `defenceView`, `decisionView`, `resultView`,
  `submissionView`, `correctionView` (both modules), `reviewView`,
  `proposalVersionView`, and the offset pages `{ items, limit, offset }`.
- The drafts controller would have gone over 150 lines, so its three success
  decorators moved to `university-research-drafts-docs.helper.ts`
  (`ApiResearchDraftCreated`, `ApiResearchDraftScanCreated`,
  `ApiResearchDraftCapabilityOk`).

## Proof

- There is one `*.response-shape.spec.ts` per controller (16), using
  `routeResponseMismatches` from the shared helper (left unchanged). Each spec
  drives the real service and mapper on fake Prisma rows from
  `university-research-shape.spec-helper.ts`. The fixtures are typed with the
  Prisma model types, so `tsc` checks that each has exactly the model's
  columns. The specs cover the first write and the replay, plus the nullable
  branches (`valid_to`, `state_changed_at`, `parent_version`, deadline
  `state`).
- Mutation check: adding `intent_id` to `correctionView` and `revoked` to
  `approvalView` made both specs fail with `not declared by ...`. Restoring
  the files made them pass.
- Checks run: jest over `src/university/(university-research|research-)` and
  `controller-response-schema-invariant.spec.ts`, `tsc --noEmit -p
  backend/tsconfig.build.json`, a `tsc` pass over the new spec files,
  `eslint --max-warnings=0` on every changed file, and
  `node scripts/check-tenancy-invariants.mjs`.
