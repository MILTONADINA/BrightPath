# Own-feature row proofs: 20 rows that were credited only by another feature's test

Date: 2026-11-27. Branch: `feature/rows-e-own-feature-20261127`.

Local diagnostic evidence only. This is not a canonical backend run, not graph
admission and not release evidence.

The roadmap counter is now feature-scoped: a title that would credit rows of
more than one spec credits only a spec it names. The 20 rows below lost their
credit because the only crediting title belonged to another feature. Each row
now has a title of its OWN feature, exercising that feature's code. A row that
is not wholly true for its feature carries `NOT_PROVEN (<exact gap>)` in every
title that names its label and id (describe blocks of unproven rows no longer
carry the id).

Counter before (scoped counter, working tree at `5ea01c4081`): all 20 rows
uncredited. Counter after: 7 credited, 13 NOT_PROVEN.

## Shared test support (spec-only, excluded from build and coverage)

- `backend/src/common/testing/feature-route-dto-census.spec-helper.ts`: reads
  the LIVE Nest route metadata of the controllers a feature module registers
  (`moduleControllers`) and reports every FR-002 finding: a body/query/param
  input that is not a class-validator DTO or a piped scalar; a reachable DTO
  (nested and parent classes included) with an unbounded string, array or
  integer (the existing `dto-scan` rule); a DTO whose unknown field the strict
  global `BrightPathValidationPipe` would not refuse with
  `whitelistValidation` or would echo; a route replacing the global pipe; a
  GET list without a typed page, without declared completeness, or whose
  `limit=101` is not refused on the `limit` value.
- `backend/src/common/testing/feature-projection-scan.spec-helper.ts`: lists
  the published `/api/v1/...` paths of a feature's routes and which of them the
  generated TypeScript projection (`packages/shared/src`) and Dart projection
  (`packages/dart-sdk/lib`) mention. Used only by `*.repo-contract.test.ts`
  files (they read outside `backend/`, so they run under
  `jest.repo-contract.config.js`, not the canonical backend mount).

## Credited rows

| Spec row | Test title (file) | Code path exercised | Mutation (expected failure) |
|---|---|---|---|
| 18 FR-002 | `feature 18 BP-GLOBAL-AC-002 FR-002: every finance-adjustments endpoint takes a bounded whitelisted DTO or piped id, ...` (`finance-adjustments/rows/feature-18-fr-002-endpoint-inputs.spec.ts`) | all 5 controllers / 23 routes of `FinanceAdjustmentsModule`, 20 reachable DTOs, strict pipe | `@Max(100)` -> `@Max(1000)` on `FinanceAdjustmentsCorrectionListQueryDto.limit`: `Tests: 1 failed, 1 total`; restored: `1 passed` |
| 19 FR-002 | `feature 19 BP-GLOBAL-AC-002 FR-002: every finance-collection endpoint ...` (`finance-collection/proof/feature-19-fr-002-endpoint-inputs.spec.ts`) | 12 controllers / 32 routes of the three finance-collection modules; waiver and dispute lists (no typed page schema) and the per-currency reconciliation aggregate proven on `FinanceWaiverService.list`, `FinanceDisputeService.list` and `reconcileByCurrency` | `Math.min(query.limit ?? 50, 100)` -> `query.limit ?? 50` in `finance-waiver-ledger.helper.ts`: `1 failed`; restored: `1 passed` |
| 22 FR-002 | `feature 22 BP-GLOBAL-AC-002 FR-002: every learner-membership endpoint ...` (`learner-membership/proof/feature-22-fr-002-endpoint-inputs.spec.ts`) | 3 controllers / 18 routes of `LearnerMembershipModule`, 18 DTOs | `ParseUUIDPipe` removed from `TransfersController.get`: `1 failed`; restored: `1 passed` |
| 24 FR-002 | `feature 24 BP-GLOBAL-AC-002 FR-002: every locale-policy endpoint ...` (`locale-policy/feature-24-fr-002-endpoint-inputs.spec.ts`) | 4 controllers / 14 routes of `LocalePolicyModule` (incl. `settings/locale-policy.controller.ts`), 14 DTOs; settings view cap via `variantsForInstitution` | `@Max(100)` -> `@Max(1000)` on `LocalePolicyListQueryDto.limit`: `1 failed`; restored: `1 passed` |
| 24 FR-004 | `feature 24 BP-AUDIT-WRITE-001 FR-004: every locale-policy mutation writes its effect and its audit fact on the one transaction client, ...` (`locale-policy/feature-24-fr-004-audit-atomicity.spec.ts`) | all 8 mutations (level create/supersede, subject create/supersede/archive, rights intake, erasure approve/execute) through their services, with distinct recording root and transaction clients; identifier-only audit changes; refused effect writes no audit | (a) `tx.audit_logs.create` removed in `writeLocalePolicyAudit`: `1 failed`; (b) `createStructureEffect(this.prisma, ...)` instead of `tx`: `1 failed` with the root write reported; restored: `1 passed` |
| 24 FR-005 | `feature 24 BP-RELEASE-AC-001 FR-005: every locale-policy route is guarded first by admission, names a catalogue operation, and is refused with the one registered 404 ...` (`locale-policy/feature-24-fr-005-release-gate.spec.ts`) | real `LocalePolicyAdmissionGuard` + `Reflector` on all 14 routes, request carrying a privileged role label, client flags and an env flag; every registered `CRON_JOBS` entry run against a recording context resolves no locale-policy controller or provider | guard line `if (id && operationAdmitted(id))` -> `if (id)`: `1 failed`; restored: `1 passed` |
| 52 FR-005 | `feature 52 BP-EXPORT-001 FR-005: cancellation, timeout and a partial source never become READY, ...` (`export/feature-52-export-lifecycle-rows.spec.ts`) | `decideGenerationOutcome` (used by the generation service), `canTransition`, `cancelDecision`, `runCohortExportWorker` timeout path, purpose -> catalogue operation id, Prisma `export_jobs`/`export_artifacts` fields and lifecycle states carry no quarantine/scan/upload semantics | cancelled -> `READY` in `decideGenerationOutcome`: `1 failed, 1 passed`; restored: `2 passed` |

## NOT_PROVEN rows (exact gap)

| Spec row | Test title starts | What is asserted true | Why the row stays unproven |
|---|---|---|---|
| 21 FR-002 | `feature 21 BP-GLOBAL-AC-002 FR-002 NOT_PROVEN (GET identity/contexts is an uncapped list; ...)` | every other identity input is a bounded whitelisted DTO; the payer obligation page is server-fixed at 100 | Product defect found, not fixed: `IdentityAccountService.listContexts` returns every live context in one response with `complete: true` hard-coded. A 100 cap changes the published `IdentityContextListDto.complete` contract ("Always true") and therefore `packages/dart-sdk` (gated by `regenerate_contract_apis.sh --check`), outside this lane. |
| 18/19/21/22/24 FR-008 | `feature NN BP-GLOBAL-AC-013 FR-008 NOT_PROVEN (the generated TypeScript projection packages/shared carries no operation of this feature; ...)` (`*.repo-contract.test.ts`) | one APPLIES/PENDING cell per global criterion per row, PENDING refuses activation, backend vocabulary; the Dart projection carries every published path (22, 25, 22, 15, 12 paths) | `packages/shared/src` contains none of the feature's paths: the portal uses hand-written wrappers. The row requires the vocabulary to be consumed unchanged by the generated TypeScript projection; generating it is outside this backend lane. |
| 19/21/22/24 FR-007 | `feature NN BP-GLOBAL-AC-008 FR-007 NOT_PROVEN (WCAG 2.2 AA, ... are properties of portal screens; ...)` | locale-neutral backend contract (decimal-string money with ISO 4217 code, ISO-8601 dates, registered codes, no defaulted country) | Every sentence of the row except locale-neutral wording is a portal screen property; no screen of these features is tested in this lane. |
| 52 FR-004 | `feature 52 BP-EXPORT-001 FR-004 NOT_PROVEN (export_jobs and export_artifacts bind no data classes and no encryption or key-custody reference; ...)` | every lifecycle state; the job binds requester, purpose, tenant/school, filters, snapshot digest and as-of, format, template and version, row/byte limits, completeness, catalogue operation, digest, expiry and retention; recipients table | No data-class and no encryption/key-custody binding exists. Adding them needs a migration and an owner key-custody decision. |
| 75 FR-015 | `feature 75 BP-INT-PROVIDER-001 FR-015 NOT_PROVEN (messaging email dispatch in communication/email never asks the exact-operation channel admission; ...)` | each approved channel admits only itself (SMS, EMAIL, WHATSAPP, PUSH); each approved factor admits only itself; a messaging SMS decision admits no factor; SMS dispatch asks the admission | Email messaging dispatch (`communication/email`) never calls `CommunicationProviderAdmissionService`. Gating it would stop school email until an owner records provider decisions: an owner decision, not a backend fix. |
| 78 FR-005 | `feature 78 BP-AUDIT-EXPORT-001 BP-EXPORT-001 FR-005 NOT_PROVEN (retrieval does not revalidate the export purpose, ...)` | acknowledgement required before any write; snapshot (recipient, destination, ack, TTL) and receipt in one transaction; retrieval refuses expired, other requester, uncovered school, tampered identity and the concurrency limit with no receipt and no read; DOWNLOAD receipt before any byte | `AuditExportService.openDownload` copies the snapshot purpose into the receipt but never revalidates it; what a "current purpose" is (for example a released legal hold) is an owner decision. The accessible warning is a portal surface. |

## Notes for review

- No production code changed. No authorization or money behaviour changed.
- The foreign tests named in the task were not edited.
- `backend/src/communication/FR-015.channel-admission.spec.ts` and
  `backend/src/export/cohort-export-proof-52-fr-005-fr-018.spec.ts` keep their
  ambiguous titles; under the scoped counter they credit nothing.
- Classification decisions a reviewer should check: feature 19's
  reconciliation route is treated as a per-currency totals aggregate, not a
  record list (it reads at most 500 groups per table and declares
  `complete`); the waiver and dispute lists declare completeness in their
  response body (`next_cursor`, `complete`) but publish no typed page schema
  in OpenAPI.

## Verifier pass (independent, 2026-11-27)

Each credited row got one fresh mutation aimed at the sentence its test was
weakest on (not the builder's mutation); restored with `git show HEAD:<path>`.

| Row | Mutation | Result | Verdict |
|---|---|---|---|
| 18 FR-002 | `finance-corrections-read.service.ts` list: `next_cursor` hard-coded `null` | test passed | NOT_PROVEN |
| 19 FR-002 | `ledger-allocation.helper.ts` list: `complete: !hasMore` -> `true` | test passed | NOT_PROVEN |
| 22 FR-002 | `progression-read.service.ts` decisions list: `complete` -> `true` | test passed | NOT_PROVEN |
| 24 FR-002 | `locale-policy-level-structure.helper.ts` list: `take` loses its `+ 1` probe | test passed | NOT_PROVEN |
| 24 FR-004 | `locale-policy-capability.guard.ts` denial log adds the actor id | passed before; fails after the added guard-log drive | STRENGTHENED |
| 24 FR-005 | admission guard admits a `super_admin` role label | test failed | NOT_PROVEN (navigation not asserted) |
| 52 FR-005 | `decideIssue` lets `scan_status: 'CLEAN'` stand in for `VERIFIED` | passed before; fails after the added issuance drive, but the only production caller never passes a scan or upload status | NOT_PROVEN (assertions kept) |

Verifier tally: 1 credited (24 FR-004), 19 NOT_PROVEN; the "7 credited" above is superseded.
A closed-vocabulary mutation (`@IsIn(CORRECTION_KINDS)` -> `@IsString() @Length(1, 40)`) also survived the 18 FR-002 test.

The FR-002 census reads DTO and Swagger metadata and the pipe only: it never
runs a list service, so a list that misreports completeness or drops its
probe row passes, and no closed-vocabulary check exists. The 13 rows the
builder already marked NOT_PROVEN keep their titles unchanged.
