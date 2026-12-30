# Release authority (P2): production mode serving and refusing on a local Docker practice stack (2026-11-27)

Evidence only. A throwaway practice key signed a production-format boot policy for one local practice target.
No real key, no owner key, no ceremony, no production host. RELEASE-AUTH-AC-012 is untouched and this record never
satisfies it (ADR-007 BR-16, `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:1100`). No ADR, receipt or
owner-decision file was edited.

- Commit: the commit that adds this file (parent `7751da37a3`, the measurement in
  `docs/evidence/p2-release-authority-remaining-20261127.md`). The backend image of the recorded run (R2) was built
  from this tree's `backend/` after its last edit: image `sha256:f1669c490da0…`, created `2026-11-28T06:36:15Z`
  (removed with the stack).
- Stack: a fresh throwaway compose project of my own, `bp-p2prac-1127`, origin `https://bp-practice.localhost:20443`,
  own named volumes, own CA, own BFF keys, own secrets. Never the first stack, never stack B. Torn down with
  `docker compose down --volumes`; the seed-phase staging signing key, the sessions file, the seed credentials, the
  TLS private keys, `stack.env` and `bff.env` were deleted. The practice generator never wrote a private key.
- Owner instruction (2026-11-27, chat): no paid hosting; simulate hosting with Docker; "yes to all": production mode
  shown serving and refusing in Docker with a throwaway signing key, as evidence only.

## 1. Does the accepted text allow this? (read before any code)

Yes, as test evidence on a non-production target, and only there.

- ADR-007 `:64-65`: "Only local implementation with disposable test keys is authorized." The practice run is
  local and its keys are disposable.
- ADR-007 `:370-373`: "Every trusted key ID is environment-separated: it is registered for exactly one environment
  and appears in only that environment's boot policy, so a staging key is never trusted by the production boot
  policy". The practice policy binds exactly one target, `self-hosted:practice-p2-1127:practice-local-docker`, and
  every practice key id appears only in that policy. "The production boot policy" is the one installed on the real
  target through the owner's protected path (`:377-383`; BR-23 `:1113`), which this is not.
- ADR-007 `:500-502`: "Staging uses the identical build-time absence mechanism, because a rehearsal must run what
  production runs". Using the production-format loader is what a rehearsal is told to do.
- ADR-007 `:1012-1018` (AC-013) forbids a *staging* boot policy in a restricted runtime and ends "AC-012 trust ("no
  key is treated as trusted") refers to production boot policies only." The practice run offers no staging
  `RELEASE_*` variable (checked below) and no production boot policy.
- TRUST-R2 receipt `docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md:39-46`, item 4: RC-1's rule "does
  **not** extend to disposable staging test keys. Such keys are: generated for staging only; trusted by no
  production or pilot boot policy; never registered as release-authority signing material; destroyed on staging
  teardown. Staging signing is test evidence only and never satisfies AC-012." `:35-36` (IP-3): "the AC-012 rule
  that no key is treated as trusted refers to production boot policies only. Staging evidence never satisfies
  AC-012."
- Limits that still bind it: ADR-007 `:85-86` "No staging policy, test key or local evidence satisfies
  RELEASE-AUTH-AC-012"; `:1010-1011` "any staging run, is not evidence that this criterion holds"; BR-16 `:1100`.

The one sentence the owner may want to tighten: TRUST-R2 item 4 says "generated for staging only". This record reads
"staging" as any local, non-production, non-pilot practice target, and makes that reading mechanical (section 2).
If the owner means only the *staging boot policy* schema, item 4 would have to say so, and this run would then
exceed it. That is an owner question, listed in section 8.

## 2. What was built

| # | Work item | Files |
| --- | --- | --- |
| 1 | Practice-root generator: production-format boot policy, root-signed boot-installation receipt, signed artifact manifest, provenance file, signed STAGED-cohort profile and four refused variants (unsigned, tampered by one byte, expired, other key), a receipt signed by another throwaway root, a policy tampered by one byte. Keys only in process memory. Refuses to write inside a git tree. | `deploy/selfhost/practice/gen-practice-release-root.mjs`, `deploy/selfhost/practice/README.md` |
| 1 | The practice-stack marker (the mechanism that keeps practice material out of a real stack), wired into the production loader after the boot policy verifies, and measured as part of TCB component 2 | `backend/src/release-authority/practice-release-stack.helper.ts`, `production-boot-policy.loader.ts`, `production-boot-probe.helper.ts` |
| 1 | Tests: the generator's own output is refused by a backend not marked as practice | `backend/src/release-authority/practice-release-root.repo-contract.test.ts`, `practice-release-stack.helper.spec.ts` |
| 2 | Tracked compose overlay, production mode, no secret, no staging variable; the marker is value-less so only an explicit export marks the stack | `deploy/selfhost/docker-compose.practice-release.yml` |
| 3 | Allowlist: computed by the generator from the typed catalogue: every entry whose `requirement_id` is a list A id, plus the two probes and the four BFF session entries (rows 5, 7, 8, 9). 54 ids; 51 enabled in the profile (probes are not profile operations; `publication.grade.history.read` left out on purpose to show the refusal). No typed entry was added (section 6). | generator |
| 4 | Labelled practice stand-in for the owner's profile admission, `DISABLED → STAGED` and cohort rows (OPEN-8 is the owner's): SQL that writes them through the control-plane triggers, actor `practice-standin-not-owner`, receipt `{"practice_standin": "PRACTICE STAND-IN … Not an owner receipt …"}` | generator output `standin-*.sql` |
| — | Run tooling | `deploy/selfhost/practice/signin-practice.mjs`, `practice-probe.mjs` |

The marker (`practiceStackFindings`): practice material is a boot policy naming any `practice-` key id, root or
target environment. It boots only if it is practice throughout and SELF_HOSTED (`PRACTICE_POLICY_MIXED`), the
runtime carries `BRIGHTPATH_RELEASE_PRACTICE_STACK=practice-evidence-only-never-ac-012` exactly
(`PRACTICE_STACK_NOT_MARKED`, `PRACTICE_STACK_MARKER_INVALID`), and the runtime is not on Vercel and observes a
`practice-*` target (`PRACTICE_STACK_MARKER_OUTSIDE_PRACTICE_TARGET`). A marked runtime refuses every non-practice
policy (`PRACTICE_STACK_REFUSES_NON_PRACTICE_POLICY`). A real environment name binds no practice target at all
(`DEPLOYMENT_TARGET_NOT_BOUND`). The mechanism only adds refusals.

What the marker cannot do: a key that was *not* produced by this generator and is named without the prefix is kept
out of a real stack only by the owner-protected installation of the real policy digest and root public key (BR-23).
No code can enforce that; the real target's own pins do.

## 3. Commands (in order)

1. `docker build -f backend/Dockerfile.selfhost -t brightpath-backend:p2prac-1127 backend` (twice: R1, then R2 after
   prettier changed two TCB files; the R1 root no longer verifies on R2 bytes, so R2 is the record).
2. Seeding phase, `NODE_ENV=development` (base + `docker-compose.staging.yml` + local overlays outside the tree):
   `generate-secrets.sh <outside>/stack.env`; `migrate.sh` ("applied 683 migration(s)", to this throwaway local
   database only); `seed.sh`; `E2E_SIGN_SYNTHETIC_ASSESSMENT_POLICY=true node seed/e2e-principals.mjs`.
3. `node signin-practice.mjs … --accounts ADMIN,TEACHER,PREPARER,STEPUP:ADMIN_GRANTED` (in the seeding phase).
4. Setup (seeding phase, development): `practice-probe.mjs --only setup` drafted and published the attendance policy
   (`POST /attendance/policies` 201, `…/publish` 201) as the granted administrator. This is fixture setup, not a
   production-mode result.
5. Root, generated inside the built image: `docker run --rm --network none --user node … node
   /gen/gen-practice-release-root.mjs --backend /app/dist --out /out/root --instance practice-p2-1127 --environment
   practice-local-docker --tenant 5e1f0001-… --school 5e1f0002-… --omit publication.grade.history.read --version 2`
   → `target=self-hosted:practice-p2-1127:practice-local-docker allowlist=54 enabled=51
   policy_digest=sha256:e08b151baac7dc04d0f4046dd64fb2d70f2eca90cebd6a494d3cb1d70a81541f`.
6. Production phase: base + `docker-compose.practice-release.yml` + local overlays; recreate only the backend per
   boot, exporting the marker only for marked boots; `psql < standin-<variant>.sql`; `practice-probe.mjs`.

Every boot printed `NODE_ENV=production`. No boot carried `RELEASE_BOOT_POLICY_FILE`,
`RELEASE_BOOT_POLICY_SHA256`, `RELEASE_PROFILE_MANIFEST_FILE`, `RELEASE_ENVIRONMENT_ID`, `MAIL_SINK_ENABLED` or
`INVITATION_CAPTURE_ENABLED` (compose config of the production phase).

## 4. Results

Principals (synthetic, `seed/e2e-principals.mjs`): TEACHER (live SCHOOL teacher grant, profile leaf at the school),
PREPARER (finance_preparer grant), ADMIN (the label-only administrator the staging journeys use: profile leaf, no
grant), ADMIN_GRANTED (`synthetic.stepup`, live school_administrator grant, no profile leaf). Sessions were created
in the seeding phase: production mode refuses sign-in (row A1).

### 4.1 Boots (R2, final image)

| Boot | Marker | Input | Boot finding (backend log) | Teacher read S2 | Teacher write S5 |
| --- | --- | --- | --- | --- | --- |
| R2-B1 | unset | good root | `PRACTICE_STACK_NOT_MARKED` | 503 `RELEASE_AUTHORITY_UNAVAILABLE` | 503 |
| R2-B2 | set | `BRIGHTPATH_RELEASE_ENVIRONMENT=production` | `DEPLOYMENT_TARGET_NOT_BOUND` | 503 | 503 |
| R2-B3/B4 | set | good root, good profile STAGED (stand-in), cohort row | none: installed, durable row `anti_rollback_version` 2 | **200** | **201** |
| R2-B5 | set | profile unsigned | installed | 503 (`NOT_ENABLED`) | 503 |
| R2-B5 | set | profile tampered by one byte | installed | 503 (`NOT_ENABLED`) | 503 |
| R2-B5 | set | profile expired (signed window ended; the row's own window still open) | installed | 503 (`NOT_ENABLED`) | 503 |
| R2-B5 | set | profile signed by another key under the owner key id | installed | 503 (`NOT_ENABLED`) | 503 |
| R2-B6 | set | boot policy tampered by one byte | `BOOT_POLICY_ANCHOR_MISMATCH` | 503 | 503 |
| R2-B7 | set | boot receipt signed by a different throwaway root | `BOOT_RECEIPT_SIGNATURE_INVALID` | 503 | 503 |

`GET /api/v1/health` answered 200 on every boot. R1 (first image) gave the same answers for every row, plus the
first serving run (teacher write 201 on 2026-11-28).

### 4.2 Operations on the serving boot (R2-B4) against the development baseline (B0, same stack, report-only gate)

| Case | Principal | Request | Development (B0) | Production practice (R2-B4) |
| --- | --- | --- | --- | --- |
| S2 list A **read**, grade: `publication.grade.draft.cohort.read` (BP-GRADE-DRAFT-001) | TEACHER | GET /academic-publication/grades/drafts/:id/cohort | 200 | **200 served** |
| S5 list A **write**: `attendance.session.open` (BP-ATTENDANCE-SESSION-001) | TEACHER | POST /attendance/configured-sessions | not run (it would consume the date) | **201 served** |
| S6 list A **money** read: `finance.report.view` (BP-FIN-VIEW-001) | PREPARER | GET /finance/ledger-reports/settlements | 200 | 404 `RELEASE.OPERATION.DISABLED` (finance guard, `not_admitted`: PENDING register cells, owner work) |
| S7 list A money write: `finance.settlement.record_manual` | PREPARER | POST /finance/settlements/manual | — | 404 `RELEASE.OPERATION.DISABLED` (same) |
| S1 `publication.grade.published.read` (BP-GRADE-PUBLISH-001) | ADMIN_GRANTED | GET /academic-publication/grades/published | 200 | 503, `EXECUTION_IDENTITY_UNRESOLVED` (finding 5.2) |
| S3/S4 `attendance.policy.draft`/`publish` | ADMIN_GRANTED | POST /attendance/policies | 201 / 201 (setup) | 503 / 503 (finding 5.2) |
| O1 compiled list A op left out of the STAGED profile | ADMIN_GRANTED | GET /academic-publication/grades/history/:id | 400 validation | 503 `RELEASE_AUTHORITY_UNAVAILABLE`, `NOT_ENABLED` |
| O2 admitted op, no session | none | GET …/grades/published | 401 | 401 `AUTH.SESSION.REQUIRED` |
| A1 BFF password sign-in (rows 5/7) | none | POST /auth/web-session/login | 401 (bogus account) | 503, `EXECUTION_IDENTITY_UNRESOLVED` (finding 5.1) |
| A2 BFF session status | ADMIN | GET /auth/web-session/status | 200 | 503 (finding 5.1) |

### 4.3 The thirteen journeys staging could not prove (run 4, class (c)): server half

Every journey route is outside list A, so the allowlist leaves it out of the build (LB-06-F15) and it is not mounted.

| Journey | Request | Development (B0) | Production practice (R2-B4) |
| --- | --- | --- | --- |
| BP-REPORT-CARD-ISSUE-001 | GET /report-cards/student/:id?termId= | 200 | 404 `NOT_FOUND` |
| BP-BLUEPRINT-0734-001 / 0741-001 case list | GET /disciplinary/conduct/cases | 200 | 404 `NOT_FOUND` |
| BP-BLUEPRINT-0741-001 purpose tabs | same | 200 | 404 `NOT_FOUND` |
| BP-BLUEPRINT-0735-001 protective measure | same | 200 | 404 `NOT_FOUND` |
| BP-BLUEPRINT-0743-001 no receipts | same | 200 | 404 `NOT_FOUND` |
| BP-BLUEPRINT-0743-001 inaccessible notice | same | 200 | 404 `NOT_FOUND` |
| BP-BLUEPRINT-0743-001 accessible notice | same | 200 | 404 `NOT_FOUND` |
| BP-BLUEPRINT-0743-FINDING-001 finalize | same | 200 | 404 `NOT_FOUND` |
| BP-TRANSPORT-ROUTE-001 add route | GET /transport/routes | 200 | 404 `NOT_FOUND` |
| BP-TRANSPORT-ROUTE-001 publish route | same | 200 | 404 `NOT_FOUND` |
| BP-TRANSPORT-ASSIGN-001 assign seat | GET /transport/assignments | 200 | 404 `NOT_FOUND` |
| BP-TRANSPORT-ASSIGN-001 not assigned | same | 200 | 404 `NOT_FOUND` |
| BP-ICT-SUPPORT-TICKET-001 | GET /it-support/tickets | 200 | 404 `NOT_FOUND` |

All thirteen are refused with no data. None answers a registered release code, so the journeys' own server-half
assertion (`RELEASE_DISABLED_CODES`, `apps/portal/e2e/not-proven-refusal.ts`) would still fail (finding 5.3). The
portal halves were not run: no one can sign in to the portal in production mode (finding 5.1).

## 5. Findings

1. **Production mode cannot sign anyone in.** The BFF login and status (`AUTHENTICATION_BFF`, pre-principal) are
   refused with `EXECUTION_IDENTITY_UNRESOLVED`: the installed adapter models only `BUSINESS_HTTP`
   (`backend/src/release-authority/release-authority-execution-registry.helper.ts:32-38`). Rows 5-8, 11, 52 and 53
   need a pre-principal adapter before any real school can use the portal. This run kept sessions made in the
   seeding phase.
2. **An invited school administrator serves nothing.** `synthetic.stepup` holds a live school_administrator grant
   but the ADR-007 execution identity has no leaf school for it, so every school-scoped operation is refused. The
   leaf school comes from exactly one `user_roles.organization_id` (`resolveLeafSchool`); the profile's organization
   can only veto a mismatch. The invited administrator has no single `user_roles` row naming the school (its profile
   also names none: `organization_id` and `school_id` empty, which is a symptom, not the cause). Corrected
   2026-11-28 after independent verification (`p2-practice-stack-verification-20261128.md`, item 7). The label
   administrator has a leaf but no grant.
   No administrator operation served in production mode. (ADR-007 §2a already notes the grant-only administrator
   gap on staging, `:453-457`.)
3. **Build-absent routes answer a generic `404 NOT_FOUND`**, not the registered `404 RELEASE.OPERATION.DISABLED`
   that feature-29 O-53-4 names as the target "also emitted for unregistered routes"
   (`docs/evidence/release-enforce-answers-20261127.md`). The refusal holds; its code does not match the journeys.
4. **Finance rows stop at the finance guard** (`finance.access.denied … not_admitted`), as the measurement predicted
   (PENDING register cells, owner work under PROFILE-R2).
5. **Pre-existing, unrelated:** `deploy/selfhost/tests/backend-env-passthrough.test.mjs` fails on dev for
   `BP_GUARDED_HISTORY_POSTGRES_URL` (declared in `backend/src/common/guarded-history-postgres.spec-helper.ts:16`,
   unchanged here).

## 6. Typed catalogue entries: none added

By exact `requirement_id`, 31 of 55 list A ids have a typed entry and 24 do not (unchanged; recomputed). None of the
24 meets "route, DTO and capability already exist on dev and the id is in the approved profile" for an entry the
installed adapter can serve:

- Rows 1-3 (`BP-TENANT-PROVISION-001`, `BP-TENANT-RESTRICT-001`, `BP-SAAS-ACTIVATE-001`): platform-operator acts with
  no tenant/school leaf; the adapter maps only TENANT and TENANT_SCHOOL(_RESOURCE) scopes
  (`release-authority-execution-registry.helper.ts:41-50`).
- Rows 4-8, 11, 52, 53 (`BP-PRINCIPAL-BIND-001`, `BP-IDENTITY-PASSWORD-001`, `BP-IDENTITY-RECOVERY-001`,
  `BP-SESSION-CREATE-001`, `BP-SESSION-REFRESH-001`, `BP-INVITATION-ACCEPT-001`, `BP-IDENTITY-MFA-001`,
  `BP-SESSION-ELEVATE-001`): own-account and pre-principal ceremonies; no role holds them
  (`backend/src/auth/role-grants/first-school-role.catalogue.ts`, `LIST_A_OPERATIONS_WITHOUT_ROLE_HOLDER`); the
  login/status/refresh/logout bindings already have entries under `BP-RELEASE-TCB-001`, and a binding may carry one
  entry only (`DUPLICATE_RELEASE_BINDING`).
- Row 9 `BP-SESSION-REVOKE-001`: a BFF principal ceremony (`/auth/web-session/sessions/:ref/revoke`), not a
  school resource.
- Rows 20, 25, 28, 41, 43, 44, 45, 46, 50, 51, 54: NOT_MAPPED with the reasons recorded in
  `docs/audit/P2_PROFILE_ROW_OPERATION_MAP_20261125.md` (row 20 `:222`, row 25 `:296`, row 28 `:303`, rows 41-54
  "Rows (views) update" `:445-552`): two competing policy stores (20), no route (25, 44, 54), role-label gated
  (28, 41), network-wide projection (43), operator lane on the same binding (45), no `PRODUCT_SPEC.md` acceptance
  text (50, 51). Row 46 `BP-OPS-SIGNAL-001`: a signal emission, no route.
- Row 55 `BP-ENROLMENT-BATCH-001`: the id is assigned, but its acceptance text is missing and the R1 amendment is
  unsigned (`docs/evidence/p2-release-authority-remaining-20261127.md:238`).

The operation catalogue gate passed after the change (section 7).

## 7. Checks run in this job

| Check | Result line |
| --- | --- |
| `npx jest --maxWorkers=3` practice specs + loader, P2 serve, AC-012, envelope, readiness, negative battery, staging loader | `Tests:       239 passed, 239 total` |
| `npx tsc --noEmit -p backend/tsconfig.build.json` | `tsc_exit=0` |
| `npx eslint --max-warnings=0` on the five changed backend files | `eslint_exit=0` |
| `node scripts/check-tenancy-invariants.mjs` | `214 current / 214 recorded identities` |
| `node scripts/check-spec-traceability.mjs` | `PASS` |
| `node --test scripts/operation-catalogue.test.mjs` | `ℹ pass 23`, `ℹ fail 0` |
| `node scripts/check-release-catalogue.mjs` | `release-catalogue: entries=96 failures=0` |
| ts-node: `LIST_A_OPERATION_IDS` against `RELEASE_CATALOGUE_ENTRIES.requirement_id` | `list_a_ids=55 typed_entries=96 list_a_with_typed_entry=31 missing=24` |
| `node --test scripts/adr007-contract.test.mjs`; `node scripts/check-release-authority-readiness.mjs` | `ℹ pass 6`; `PASS: release security verdict BLOCKED (fail-closed, no profile approved or named)` |
| `node --test deploy/selfhost/tests/*.test.mjs` | `ℹ pass 49`, `ℹ fail 1` (the pre-existing finding 5.5) |
| `bash scripts/semgrep-invariants-ratchet.sh` (twice) | NOT PASSED: `Semgrep scan errors: 2 (baseline 0)`, per-file timeouts in two unchanged files (`backend/src/common/errors/error-codes.ts`, `backend/src/financial/financial.service.spec.ts`) at a host load average above 70. Diagnostic on the five changed backend files with the same config: `changed-file semgrep findings=0 errors=0` |
| Mutation proofs (each refusal disabled, practice specs run, file restored from a byte copy and compared with `shasum`; the helper is a new file, so `git show HEAD:path` could not restore it) | `not-marked` 4 failed; `marker-invalid` 1; `outside-practice-target` 2; `refuses-non-practice` 1; `mixed` 4; `loader-hook` 1; `profile-quorum` 1; loader+verifier anchor 1 failed. Disabling only the loader's anchor check left the suite green: `verifyBootPolicy` checks the same anchor again |

## 8. What this does and does not satisfy

Does:

- shows the production-format loader, receipt verifier, artifact admission, profile trust and ADR-007 gate serving a
  list A read and a list A write in a running `NODE_ENV=production` container, and refusing unsigned, tampered,
  expired and wrong-key profiles, a tampered policy, a receipt from another root, an unmarked stack and a real
  environment name;
- counts as the kind of rehearsal ADR-007 asks for before production (`:500-502`), and as test evidence under
  TRUST-R2 item 4.

Does not:

- satisfy RELEASE-AUTH-AC-012 or any BR step (`:85-86`, `:1010-1011`, BR-16 `:1100`);
- approve a profile, admit a manifest, or stand in for OPEN-8: the profile approval, `DISABLED → STAGED` and cohort
  rows are practice stand-ins written by SQL, labelled as such in every row;
- prove the finance rows, any administrator operation, sign-in, or a portal journey (findings 5.1-5.4).

Owner questions:

- TRUST-R2 item 4 "generated for staging only": does it cover a local production-format practice stack (as read
  here), or only the staging boot policy schema?
- OPEN-8, unchanged: which grant identifies the owner's operator session on the control plane.

## What this does not show

- No real key: three throwaway Ed25519 keys existed only in the generator process's memory and were never written,
  printed or committed.
- No ceremony: no hardware token, no owner signature, no owner receipt; the boot-installation receipt is signed by
  the throwaway practice root.
- No production host: one local Docker project on this laptop, torn down.
- AC-012 untouched.
