# Row close: feature 57 FR-029 (portal online-only, signed-profile refusal), 2026-11-28

Branch `feature/rowclose-57-offline-portal-20261128`, from the dev tip
`f1f8335526`. One row, one commit.

## FR-029: kind (c)

Row text (`features/feature-57-api-sync.md:121`): "The portal is online-only in
`FIRST_SCHOOL_PORTAL_V1` (LB-18): the generic portal offline queue
(`apps/portal/src/lib/offline/queue-manager.ts`, `useOffline.ts`,
`offline-replay.ts`) and the stale service worker MUST be disabled and purged
before activation, every `BP-OFFLINE-*` row is disabled, and the server MUST
refuse offline operations that the signed profile does not list."

Kind (c): the missing behaviour that the documents specify was built (start-up
purge of every cache) and the missing proofs were written; the production key
ceremony stays an owner act (TRUST-R1/TRUST-R2), which this row does not need,
because the row asks for refusal and refusal holds with or without keys.

### Why the row was uncredited (before)

Every crediting backend title said `NOT_PROVEN`, for three reasons:

1. `offline-refusal.row-proof-w15-57.spec.ts` (14 titles): "portal
   disable/purge of useOffline and stale service worker untested; three helper
   mutations survive". No retained record named the three mutants.
2. `fr-029-portal-online-only.repo-contract.test.ts`: "the server profile is
   in-repo code with no signing key or verification path, so the signed
   profile cannot be exercised, and purging a queue already written on a user
   device is a client-side migration outside backend/src".
3. `sync-feature-57-fr020-029-rows.spec.ts`: "portal queue/service-worker purge
   not backend-provable".

And the portal proof file carried its own `NOT_PROVEN`: "caches of a
non-legacy worker are not deleted at start-up".

### Sentences relied on

- `features/feature-57-api-sync.md:121` (the row, quoted above).
- `features/feature-27-offline-boundaries.md:69` (FR-011): "PWA mode MUST be a
  profile switch that can be turned off; with it off no service worker
  registers, an already installed worker is unregistered within one visit and
  all stores are purged." With PWA mode off (O-27-2), "all stores" includes
  Cache Storage, so start-up must delete caches of any worker, not only the
  two legacy names.
- `features/feature-57-api-sync.md:345`: "None of this enables an operation:
  enablement still needs the signed receipts (PROFILE-R1, PROFILE-R2, TRUST-R1,
  TRUST-R2)."
- `features/feature-57-api-sync.md:354` (PROFILE-R1-ENVELOPE): "PROFILE-R1
  approval of FIRST_SCHOOL_PORTAL_V1 and the ADR-007 signed envelope ... Until
  signed, ADR-007 stays Proposed and no row is ENABLED." So "the signed
  profile" is the ADR-007 profile manifest.
- `features/feature-57-api-sync.md:179`: "Only operations listed by the signed
  profile with a journey descriptor are accepted".
- `BLUEPRINT.md:978`: "visible/executable in release only after the later
  exact-artifact signed profile also admits it." The signed profile binds an
  exact artifact, so the in-repo per-record allowlist
  (`SYNC_OFFLINE_RELEASE_PROFILE`) is in force only inside the build that the
  signature covers.
- `features/feature-57-api-sync.md:372`: the portal is online-only: "nothing is
  written to IndexedDB/localStorage, no service worker registers and old
  registrations are removed".

### What was built

- `apps/portal/src/lib/offline/portal-offline-custody.ts`:
  `enforcePwaModeOff` (run on every load by `retire-legacy-sw.ts`) now deletes
  every Cache Storage entry, whatever its name, through `purgeAllCacheStorage`
  (the one INV-SEC-047 function allowed to list cache names). It runs after
  every worker is unregistered, so a worker cannot refill what was just
  deleted. Before this, start-up deleted only `brightpath-v1` and
  `brightpath-runtime`; a non-legacy worker's caches were cleared only on
  session revocation.
- `apps/portal/src/retire-legacy-sw.ts`: comments only (import graph and
  what PWA-mode-off removes).

No backend source changed. No endpoint, DTO, migration, catalogue or
release-authority code changed.

### Proofs

Portal (`apps/portal/src/tests/features/feature-57/FR-029.portal-offline-purge.test.ts`):
the former `NOT_PROVEN` case is now
`BP-OFFLINE-STORAGE-ARCHITECTURE-001 FR-029 a non-legacy worker and every cache
it wrote are purged at start-up, the worker unregistered before any cache is
deleted`. It imports the real `retire-legacy-sw` start-up module against a
recording worker container and Cache Storage.

Backend, new
(`backend/src/sync/offline-signed-profile-refusal.row-proof-57.spec.ts`), with
the real deployed operation catalogue, ReleaseAdmissionGuard,
ReleaseAuthorityGate, fence interceptor, Ed25519 profile verification and
SyncOperationController (disposable in-memory keys; store, authentication,
the separate feature 28 recovery guard and the domain services replaced):

- `BP-OFFLINE-JOURNEY-ADMISSION-001 BP-OFFLINE-INTENT-001 FR-029 an offline
  write the signed profile does not list is refused before the handler runs;
  the listed read is served`
- `BP-OFFLINE-JOURNEY-ADMISSION-001 BP-OFFLINE-SEND-001 FR-029 a listing the
  trusted signature does not cover enables no offline write, and only the
  signed listing does` (no installed keys, an untrusted signer, a column widened
  without re-signing, a profile signed for another artifact: all refused and no
  handler call; the trusted signed listing serves both routes)

Backend, strengthened (`backend/src/sync/offline-refusal.row-proof-w15-57.spec.ts`):
the 14 titles lost `NOT_PROVEN` after new assertions killed every surviving
mutant (table below). Titles `sync-feature-57-fr020-029-rows.spec.ts` (FR-029)
and `fr-029-portal-online-only.repo-contract.test.ts` lost their now-false
`NOT_PROVEN` reasons. No assertion was deleted.

### Mutation results

Backend helper probe: 46 single-line mutations of
`graph-api-sync-policy-helper.ts`, `sync-operation-validate.helper.ts`,
`offline-preload-profile-gate.helper.ts`, `sync-offline-profile.ts` and
`sync-operation.service.ts`, each run against
`offline-refusal.row-proof-w15-57.spec.ts`. Before the new assertions 22
survived (catalogue, descriptor-missing and descriptor-incomplete admission,
credential, request_id, digest and self-dependency refusal, approval policy
change, conflict in status, PWA store admission, signed URL and queued
mutation in the worker policy, journey and digest checks in
`validateOperation`, cursor age, partition fence, revoked-report purge, and
the evidence matrix's survived/failed lists). Two of those 22 were equivalent
harness mutants (the foreground default and an added alternation that did not
change the regex); they were replaced by real mutants (background reconcile
forced on, guaranteed-delivery claim dropped). After the new assertions, 46 of
46 were killed.

Signed-profile probe (`offline-signed-profile-refusal.row-proof-57.spec.ts`):

- G1, the signed listing is not consulted (all three listing checks in the
  gate removed together; each one alone is redundant by design): killed, 2 of 2
  failed.
- G2, the signature quorum is not checked: killed, 1 failed.
- G3, the listing is read from the mutable column instead of the signed bytes:
  killed, 1 failed.

Portal probe (`FR-029.portal-offline-purge.test.ts`):

- P1, the start-up cache purge removed: killed, 1 failed.
- P2, caches purged before the unregister: killed, 1 failed.

Every mutant was restored from memory and its file re-checked with
`git status`.

### What the CTO must regenerate

Nothing. No controller, DTO, catalogue, OpenAPI or generated client changed.

### Open questions and notes

- Owner act, not a blocker for this row: production holds no trusted key
  (TRUST-R1/TRUST-R2, `release-trust-registry.ts` is empty), so every offline
  operation is refused in production today, as the `uninstalled` case asserts.
- `backend/src/sync/sync-fr029-unlisted-offline-rows.spec.ts` still carries six
  FR-029 titles marked `NOT_PROVEN (fixer reported unproven)`. They do not
  credit the row; this job did not re-verify them and left them unchanged.
- The per-record offline operation allowlist (`SYNC_OFFLINE_RELEASE_PROFILE`)
  is code in the signed artifact, not a field of the profile manifest. The
  row is satisfied because the signed profile binds the exact artifact
  (`BLUEPRINT.md:978`). If the CTO wants each record operation id listed in
  the profile manifest itself, that is a release-authority schema change.
  Nothing in the row requires it.
- Environment: `tsc -p tsconfig.build.json` in this clone reports
  `restricted_at` errors in clinic/gdpr/health files that this change does not
  touch. `prisma/schema.prisma` has the column, so the generated Prisma client
  in this clone is stale. The portal `prettier --check` cannot load
  `prettier-plugin-tailwindcss` here; portal eslint is clean.
