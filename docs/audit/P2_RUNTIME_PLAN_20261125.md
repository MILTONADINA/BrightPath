# P2 — Plan: make production mode SERVE instead of 503 (ADR-007 runtime envelope, LB-09 / LB-10)

| Field | Value |
| --- | --- |
| Date | 2026-11-25 |
| Branch / base | `docs/p2-runtime-plan-20261125` from `740d2d3997` (`origin/dev`) |
| Scope | Plan only. No source, catalogue, OpenAPI, migration or generated file is changed by this document. Nothing here is signed, installed or activated. |
| ADR | `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` was read and **not edited**. Its sha256 in this tree is `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`, which is the digest bound by `docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md`. |
| Inputs | `docs/audit/P2_ABSENCE_MEASUREMENT_20261125.md` (this tree); `docs/audit/P2_A9_CONTROL_PLANE_20261125.md` and `docs/audit/P2_PROFILE_ROW_OPERATION_MAP_20261125.md` (read with `git show origin/chore/p2-a9-map-20261125:<path>`, branch head `1693233ebf`); `backend/src/release-authority/**`; `backend/src/release-catalogue/**`; `backend/scripts/release-observe.mjs`; `backend/operation-catalogue.json`. |

Paths are repository-root-relative. "ADR:n" means a line of the ADR file
above. Statements in quotation marks are verbatim. A place where the ADR text
does not settle a choice is marked **OPEN** and quotes the ADR text that comes
closest.

## 0. Starting facts

The measured facts given for this task are taken from
`docs/audit/P2_ABSENCE_MEASUREMENT_20261125.md`. They were **not**
re-measured here, because that needs a 12 GB heap backend build:

- the built artifact registers 3193 routes whatever the allowlist (§2, §4.2);
- no allowlist source exists in the tree, and narrowing happens only at runtime
  through `RELEASE_BUILD_ALLOWLIST_JSON` (§1.1, §4.2);
- the BFF switch adds 7 routes and `SWAGGER_EXPORT` adds 18 (§4.1);
- the catalogue has 68 entries; controllers are 11 FULLY_IN, 19 MIXED and
  1038 FULLY_OUT (§2.1);
- 37 registered routes are missing from OpenAPI (§5);
- `release.control.*` binds `/release-control/*`, not `/release-authority/*` (§1.3, P2-A9);
- only 12 of the 55 amended PROFILE-R1 rows map to catalogue operations (row map).

These were re-checked in this session:

- `node scripts/check-release-catalogue.mjs` → `release-catalogue: entries=68 failures=0 catalogue_unmapped_binding_total=3144`.
- `node scripts/generate-operation-catalogue.mjs --check` → `sha256:36183f2d…f8da count=3296 unclassified=67 check`.
- `backend/operation-catalogue.json` holds 3296 operations: 3212 `backend:`, 7 `control-plane:`, 67 `edge:` and 10 `job:`.

## 1. The exact code path that answers 503 today

Take a production request (`NODE_ENV` absent or `production`, or `VERCEL=1`)
to any route other than the two probes. The global guards run in order
(`backend/src/app.module.ts:420-424`): `ReleasePreGateThrottlerGuard`, then
`ReleaseAdmissionGuard`, then `ReleaseOperationGuard`. The 503 is thrown in the
second guard, as follows.

1. `backend/src/common/guards/release-admission.guard.ts:94`:
   `isReleaseRestrictedRuntime(process.env)` is true (`:177-190`; an absent
   `NODE_ENV` counts as production, `:184`).
2. `:96-101`: the handler is not `@ReleaseAuthorityProbe()`. The only probes are
   `backend/src/common/health.controller.ts:41` (`GET /health`) and `:51`
   (`GET /health/detailed`).
3. `:107-109`: the UX-evidence decision never serves, because its signed-profile
   term is constant false (`:48-50`).
4. `:117-119`: `RELEASE_AUTHORITY_GATE` is provided
   (`backend/src/release-authority/release-authority.module.ts:76`, imported at
   `backend/src/app.module.ts:406`), so the guard delegates to
   `admitter.admitRestricted(context)`.
5. `backend/src/release-authority/release-authority-gate.service.ts:63-74`
   derives `backend:<METHOD> <route>` (`release-authority-gate.helper.ts:117-124`)
   and calls `decide` → `decideAdmission`.
6. `backend/src/release-authority/release-authority-decision.helper.ts:54-56`
   calls `verifyBootPolicy(policy_bytes, anchor_digest, observation)`. All three
   are `null`, so `backend/src/release-authority/boot-policy-verifier.helper.ts:101-102`
   returns `BOOT_POLICY_NOT_INSTALLED`.
7. `deps.deny` → `release-authority-gate.service.ts:175-180` logs
   `release_authority_denied_total{reason=BOOT_POLICY_NOT_INSTALLED}` and throws
   `releaseAuthorityUnavailable()`
   (`backend/src/common/guards/release-admission.guard.ts:166-174`):
   **503 `RELEASE_AUTHORITY_UNAVAILABLE`**.

Why the boot source is null: the `RELEASE_AUTHORITY_BOOT` factory
(`release-authority.module.ts:45-74`) calls `bootReleaseAuthority`
(`release-authority-boot.provider.ts:25-48`). That calls `installProductionBoot`
(`production-boot-policy.loader.ts:106-130`), which returns
`uninstalledBootSource(env)` (`release-authority-gate.helper.ts:77-88`) because
`BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE` and
`BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST` are both unset
(`production-boot-policy.loader.ts:157-160`). The execution registry is attached
only when there are zero findings (`release-authority-boot.provider.ts:40-41`),
so it is absent as well.

### 1.1 The refusals behind the first one

Clearing `BOOT_POLICY_NOT_INSTALLED` does not make anything serve. Read in code
order, each later check is the next refusal:

| # | Where | Refusal | Cleared by piece |
| --- | --- | --- | --- |
| R1 | `release-authority-decision.helper.ts:54-56` | `BOOT_POLICY_NOT_INSTALLED` / any `verifyBootPolicy` finding (503) | P8 |
| R2 | `production-boot-policy.loader.ts:188-198`, `boot-installation-inputs.helper.ts:23-43` | `BOOT_RECEIPT_*` → uninstalled (503) | P8 |
| R3 | `production-boot-probe.helper.ts:139-157` | `BOOT_ARTIFACT_MANIFEST_*` → uninstalled (503) | P4, P8 |
| R4 | `release-authority-decision.helper.ts:57-58` | `DEPLOYMENT_IDENTITY_UNKNOWN` (503) | P8 |
| R5 | `:59-60` | `NOT_CATALOGUED` (503): the id is absent from the shipped `operation-catalogue.json` | P1, P4 |
| R6 | `:74-84` | `NOT_ENABLED` (503): no trusted `STAGED`/`ENABLED` manifest lists the op | P5, P8 (admission + activation) |
| R7 | `release-authority-gate.service.ts:102-106` via `release-authority-execution-registry.helper.ts:37-38` | `EXECUTION_IDENTITY_UNRESOLVED` (503): only `BUSINESS_HTTP` entries with TENANT/SCHOOL scope get an execution definition | P1, P6 |
| R8 | `release-authority-decision.helper.ts:124` | `RAW_RESPONSE_ADAPTER_NOT_INSTALLED` (503) for `@Res()`/`@Next()` handlers | out of scope for this plan; any such row stays disabled |
| R9 | `backend/src/common/guards/release-operation.guard.ts` (global, `app.module.ts:424`) → `backend/src/release-catalogue/release-catalogue-admission.service.ts:34` | `PRODUCTION_ADMISSION_ACCEPTED` is the constant `false` (`backend/src/release-control/release-control-runtime.helper.ts:48`), so the set is empty → **404 `RELEASE.OPERATION.DISABLED`** for every non-boot-rule entry | P7 |

So "serve" needs all of P1–P8 below. If only R1 were fixed, the response would
move from 503 to another 503 and then to a 404.

## 2. Two operation-id namespaces are live at once (read this before P1)

- The ADR-007 gate checks ids of the form `backend:<METHOD> <path>` against the
  catalogue read from `backend/operation-catalogue.json`
  (`production-boot-probe.helper.ts:81-86`, `build-artifact-identity.helper.ts:57-85`).
  That file is a static source scan of **every** controller, independent of
  environment and allowlist (`scripts/generate-operation-catalogue.mjs:2-20`).
- The feature-39 guard, the build contract
  (`backend/src/release-catalogue/adr007-release-build.helper.ts`), the runtime
  exclusion and the execution registry all use the typed entries'
  `catalogue_operation_id` (for example `finance.fee_item.create`, in
  `backend/src/release-catalogue/release-catalogue.entries.ts`). The registry
  bridges the two through `executionOperationId(binding)`
  (`release-authority-execution-registry.helper.ts:74-76`).
- The boot-policy control list mixes both forms: `backend:GET /api/v1/health`
  and `control-plane:release-authority.*`
  (`backend/src/release-authority/release-authority.types.ts:36-46`).

**OPEN-1 (namespace of the release allowlist).** ADR:313-314 says
"`catalogue_operation_id` identifies one immutable operation **type** in the
build catalogue and release allowlist", and ADR:558 says the profile carries
"the complete enabled `catalogue_operation_id` set and dependency closure".
The ADR does not say which of the two in-tree catalogues is "the build
catalogue". Its own control-plane table uses the binding form for probes
(ADR:108-109) and the semantic form for control-plane ids (ADR:110-119). Every
piece below is written so it works under either answer, but P2 and P4 must pick
one before code.

## 3. Missing pieces, in dependency order

Size estimates: S < 150 changed lines, M 150–600, L 600–1500, XL > 1500. These
are estimates from file sizes in this tree (for example,
`release-catalogue.entries.ts` is 1690 lines for 68 entries, about 25 lines per
entry). They are not measurements.

```
P1 catalogue entries ─┬─> P2 allowlist source + build step ─> P3 pinned BFF-on env ─> P4 absence build ─┐
                      └─> P6 execution adapters (non-BUSINESS_HTTP, platform scope)                     │
P5 control plane (route→id binding, gate class, ControlAuthority) ──────────────────────────────────────┤
P7 single runtime store (feature-39 guard)                                                               │
P8 signed/protected boot inputs + owner admission/activation acts  <─────────────────────────────────────┘
```

P5, P6 and P7 are code that can proceed in parallel with P2–P4. P8 is the
owner-act tail. It needs the P4 artifact (to sign its manifest) and the P5
control plane (to admit and activate a profile at runtime).

---

### P1 — Catalogue entries for the 43 unmapped rows

Classification of the 43 rows the row map lists as UNMAPPED. Candidate bindings
were checked one by one against `backend/operation-catalogue.json` in this
session (PRESENT means the exact `backend:<binding>` id exists there). Choosing
**one** binding per row where several exist is a product/register decision,
not something this plan settles.

**A. Entry already exists; only the requirement binding is missing (3 rows).**
These entries carry `requirement_id: BP-RELEASE-TCB-001` instead of the profile
row (row map, Summary).

| # | Row | Existing entry → binding |
| --- | --- | --- |
| 5 | `BP-IDENTITY-PASSWORD-001` | `auth.bff.web_session_login` → `POST /api/v1/auth/web-session/login` |
| 7 | `BP-SESSION-CREATE-001` | `auth.bff.web_session_login`, `auth.bff.web_session_status` → `GET /api/v1/auth/web-session/status` |
| 8 | `BP-SESSION-REFRESH-001` | `auth.bff.web_session_refresh` → `POST /api/v1/auth/web-session/refresh` |

**OPEN-2 (one entry, several rows).** ADR:482-483: "The catalogue maps each ID
to an atomic product requirement and acceptance set". Rows 5 and 7 both need
login, and the entry shape has one `requirement_id`. The ADR does not say
whether that field may list several rows, or whether one row must own the entry
and the other declare it as a dependency.

**B. A route exists; a new entry is needed (36 rows).**

| # | Row | Candidate binding(s), all PRESENT | Controller source |
| --- | --- | --- | --- |
| 1 | `BP-TENANT-PROVISION-001` | `POST /platform/tenants`; `GET /platform/tenants/provision/:intentId` | `platform/platform-tenants.controller.ts`; `domain-persistence/tenant-platform-lifecycle.controller.ts` |
| 2 | `BP-TENANT-RESTRICT-001` | `POST /platform/tenants/:tenantId/restrictions` (+ `/:restrictionId/lift`) | `tenancy-lifecycle/tenant-restriction.controller.ts` |
| 3 | `BP-SAAS-ACTIVATE-001` | `POST /platform/tenants/:tenantId/subscriptions` **or** `POST /platform/tenants/:tenantId/subscription` | `tenancy-lifecycle/tenant-subscription-terms.controller.ts`; `platform/platform-subscriptions.controller.ts` |
| 4 | `BP-PRINCIPAL-BIND-001` | `POST /identity/principal-bindings` | `identity/identity-account.controller.ts` |
| 6 | `BP-IDENTITY-RECOVERY-001` | `POST /auth/web-session/recovery/start`, `…/recovery/complete`, `…/setup/complete` (registered only with ceremonies on, see P3) | `auth/web-ceremonies/recovery-ceremony.controller.ts` |
| 9 | `BP-SESSION-REVOKE-001` | `POST /auth/web-session/logout` (entry exists) plus `POST …/sessions/:ref/revoke`, `POST …/sessions/revoke-all`, `GET …/sessions` (no entry; BFF-only, P2-A8) | `auth/bff-web-session.controller.ts`; `auth/web-native-credentials.controller.ts` |
| 10 | `BP-INVITATION-ISSUE-001` | `POST /identity/invitations` | `identity/identity-invitations.controller.ts` |
| 11 | `BP-INVITATION-ACCEPT-001` | `POST /identity/invitations/accept` | same |
| 12 | `BP-INVITATION-REVOKE-001` | `POST /identity/invitations/:id/revoke` | same |
| 13 | `BP-GRANT-ISSUE-001` | `POST /access/role-grants` | `auth/role-grants/role-grants.controller.ts` |
| 14 | `BP-GRANT-REVOKE-001` | `POST /access/role-grants/:id/revocations` | same |
| 15 | `BP-ACADEMIC-CALENDAR-001` | `POST /academic/calendars`, `POST /academic/calendars/:id/publish`, `GET /academic/calendars` | `academic-versions/academic-calendar-version.controller.ts` |
| 16 | `BP-ACADEMIC-LEVEL-001` | `POST`/`GET /academic/grade-levels` (legacy alternative `/classes/grade-levels`) | `academic-grade-levels.controller.ts` |
| 17 | `BP-ACADEMIC-SUBJECT-001` | `POST /academic/subject-versions` (+ `/:id/supersede`, `GET`) | `locale-policy/locale-policy-subject.controller.ts` (scanner auth class `none-declared`: needs review before cataloguing) |
| 18 | `BP-ACADEMIC-COHORT-001` | `POST /academic/cohorts` (+ `/:cohortKey/supersede`, `GET`) | `academic-versions/academic-cohort-version.controller.ts` |
| 19 | `BP-ACADEMIC-ASSIGNMENT-001` | `POST`/`GET /academic/assignments` | `academic-versions/academic-assignment-version.controller.ts` |
| 20 | `BP-ASSESSMENT-POLICY-001` | `POST /academic/assessment-policies` (+ `/:id/supersede`, `GET`) | `academic/academic-assessment-policy.controller.ts` |
| 21 | `BP-ENROLMENT-CREATE-001` | `POST /academic/enrollment` (also called by the e2e roles suite) | `academic/academic-enrollment-create.controller.ts` |
| 22 | `BP-PROGRESSION-WITHDRAW-001` | `POST /enrollments/:id/withdraw` **or** `POST /academic/enrollment/exit` | `enrollments/enrolment-exit.controller.ts`; `misc/misc-enrollment-history.controller.ts` |
| 23 | `BP-ATTENDANCE-POLICY-001` | `POST /attendance/policies`, `POST /attendance/policies/:id/publish`, `GET /attendance/policies/current` | `attendance/attendance-policy.controller.ts` |
| 24 | `BP-ATTENDANCE-SESSION-001` | `POST`/`GET /attendance/configured-sessions`, `GET …/:id/roster` | `attendance/attendance-configured-session.controller.ts` |
| 26 | `BP-ATTENDANCE-COMMIT-001` | `POST /attendance/configured-sessions/:id/commits`; `GET …/:id/commit` | `attendance/attendance-configured-commit.controller.ts`; `attendance/attendance-commit-read.controller.ts` |
| 27 | `BP-ATTENDANCE-CORRECT-001` | `POST /attendance/commits/:id/corrections` | `attendance/attendance-correction.controller.ts` |
| 28 | `BP-ATTENDANCE-PROJECTION-001` | `GET /attendance/projections/cohorts/:cohortId/learners`, `GET …/learners/:studentId/courses` | `record-boundaries/attendance-projections/attendance-projections.controller.ts` |
| 29 | `BP-ASSESSMENT-DEFINE-001` | `POST /academic/assessments`; `GET /academic/assessments` | `academic/academic-structure.controller.ts`; `academic/academic-assessment-read.controller.ts` |
| 31 | `BP-GRADE-SUBMIT-001` | `POST /academic-publication/grades/submissions` | `academic-publication/academic-publication-grades.controller.ts` |
| 34 | `BP-GRADE-CORRECT-001` | `POST /academic-publication/grades/:versionId/corrections` | `academic-publication/academic-publication-publication.controller.ts` |
| 35 | `BP-GRADE-WITHDRAW-001` | `POST /academic-publication/grades/:versionId/withdrawal` | same |
| 41 | `BP-STATEMENT-VIEW-001` | `GET /finance/statements/:studentId` **or** `GET /finance/students/:studentId/statement` | `record-boundaries/finance/statement-cohort.controller.ts`; `finance/finance-students.controller.ts` |
| 43 | `BP-REPORT-VIEW-001` | `GET /reports/:projection` | `reports/report-projection.controller.ts` |
| 45 | `BP-AUDIT-SEARCH-001` | `GET /audit/search`, `POST /audit/search/snapshots` | `audit/audit-search-snapshot.controller.ts` |
| 46 | `BP-OPS-SIGNAL-001` | `GET /ops/signals/:journey` (also `GET /ops/signals` in another controller) | `cohort-profiles/ops-signals.controller.ts`; `audit/api-provider-observability.controller.ts` |
| 50 | `BP-LEARNER-ONBOARD-001` | `POST /schools/:organizationId/learner-onboarding` | `learner-onboard/learner-onboard.controller.ts` |
| 51 | `BP-LEARNER-ONBOARD-BATCH-001` | `POST /enrollments/batches`, `…/:batchId/commit`, `…/:batchId/cancel`, `GET …/:batchId`, `GET …/:batchId/items` | `enrollments/learner-batch/learner-batch.controller.ts` (entries.ts:1570-1574: "the profile rows for this batch are not register rows yet") |
| 52 | `BP-IDENTITY-MFA-001` | `POST /auth/web-session/mfa/{challenge,enroll,verify}`, `GET …/mfa/factors` (ceremonies on) | `auth/web-ceremonies/mfa-ceremony.controller.ts`; `auth/web-ceremonies/bff-mfa-challenge.controller.ts` |
| 53 | `BP-SESSION-ELEVATE-001` | `POST /auth/web-session/elevate` (ceremonies on) | `auth/web-ceremonies/elevation-ceremony.controller.ts` |

All paths are under `/api/v1`, and all sources are under `backend/src/`.

**C. No route found, or not an operation (4 rows).**

| # | Row | Finding | Status |
| --- | --- | --- | --- |
| 25 | `BP-ATTENDANCE-CAPTURE-001` | No distinct capture/mark route on configured sessions. `PUT`/`POST /attendance/configured-sessions/:id/marks` are ABSENT; capture may travel inside the commit body. | **OPEN-3**: new operation, or part of row 26's commit? |
| 44 | `BP-AUDIT-WRITE-001` | A property of every protected mutation ("Required audit fact with each protected mutation"), not an invocable route | **OPEN-4** |
| 54 | `BP-CRASH-EVENT-001` | No route matches `crash`. The nearest is `POST /logs/errors` (`logs/logs.controller.ts`, session-authenticated); its semantics were not verified | probably a **new operation** |
| 55 | `UNASSIGNED` | The amendment forbids inventing its id | cannot be catalogued |

**OPEN-3** has no ADR text that decides it. ADR:473-480 allows one node with
several bindings, but only "when their authentication, scope, canonical input
and effect semantics are identical".

**OPEN-4.** ADR:461-462 says "Every executable entry point and independently
authorizable effect has one stable `catalogue_operation_id`". ADR:477-479 says
"A route/job that may trigger independently gated downstream effects
references distinct child operation nodes". The ADR does not say whether an
audit fact is an independently authorizable child effect, which would need an
id and a child node, or part of each parent's effect, which would need no id.

**D. Rows the row map counts as mapped but which have only a read entry (3 rows).**
Row 30 (`BP-GRADE-DRAFT-001`) maps only to the cohort **read**; its write
`PUT /academic-publication/grades/drafts/:assessmentId/:learnerId` is PRESENT
but uncatalogued. Row 32 (`BP-GRADE-APPROVE-001`) maps only to the history read;
its write `POST …/grades/:versionId/decision` is uncatalogued. Row 33
(`BP-GRADE-PUBLISH-001`) maps only to the published read; its write
`POST …/grades/:versionId/publication` is uncatalogued. These need entries too,
or the rows cannot execute.

Two further cross-checks before cataloguing:

- ADR:723-725 makes invitation accept `PRE_PRINCIPAL`. The candidate route for
  row 11 is session-authenticated (scanner `supabase-session`). Either the
  binding or the class must change. The ADR decides the class, so this is a
  finding, not an OPEN item.
- Rows 1–3 are platform-operator operations. Their scope is neither TENANT nor
  SCHOOL, so `scopeKindOf` (`release-authority-execution-registry.helper.ts:41-51`)
  returns null for them (see P6).

- **Files:** `backend/src/release-catalogue/release-catalogue.entries.ts`, or new
  per-family literal-data files beside it, modelled on
  `release-catalogue-finance-bindings.helper.ts`;
  `backend/src/release-catalogue/release-catalogue-fr-007.spec.ts` (its pinned
  id→binding map); `scripts/check-release-catalogue.mjs`.
- **Test that proves it wrong:** a new repo-contract test. Load the amended
  PROFILE-R1 table, and for every row id except `UNASSIGNED` assert at least one
  entry with that `requirement_id` (or an accepted multi-row field, see OPEN-2),
  and assert that every write a row names has an entry. Today it fails with 43
  missing rows plus the 3 read-only rows. Also: `check-release-catalogue.mjs`
  must still print `failures=0`, and a deliberately mis-typed binding must make
  it fail with `UNRECOGNIZED_BINDING`.
- **Size:** about 85–110 new entries × ~25 lines ≈ **L–XL (2100–2750 lines of
  literal data)**, plus about 150 lines of tests. 4 rows are blocked on OPEN-2,
  OPEN-3, OPEN-4 or the amendment.

---

### P2 — In-tree allowlist source and its build step

Today `ReleaseBuildContract.allowlist` is a caller-supplied `string[]`
(`backend/src/release-catalogue/adr007-release-build.helper.ts:17-21`).
`release-observe.mjs` refuses to run without `--allowlist-file`
(`backend/scripts/release-observe.mjs:70-72`), and no workflow or package script
supplies one (measurement §1.1).

Needed:

1. A committed allowlist for the profile: the P1 ids of the enabled rows, their
   declared `dependencies` closure, the two probes, the control-plane set (P5)
   and the four BFF session ids. It is generated, never hand-listed.
2. A deterministic generator with `--check` (freshness gate), modelled on
   `scripts/generate-operation-catalogue.mjs`: profile rows → entries →
   dependency closure → sorted JSON with a content digest.
3. The production build step reads that file. It replaces the
   `RELEASE_BUILD_ALLOWLIST_JSON` runtime variable
   (`release-catalogue.module.ts:51-63`, `release-catalogue-startup.service.ts:51`)
   as the source of truth.

**OPEN-5 (where the allowlist comes from: the profile/artifact cycle).**
ADR:493-496 says "the build removes every operation no enabled profile
declares, so a route, job, callback or provider adapter that exists only for
another supported profile is not compiled". ADR:543-544 says "A profile
manifest references exactly one admitted compatible artifact manifest". The
build therefore needs the profile's operation set before any profile manifest
can exist. The ADR does not name the pre-manifest document that serves as the
in-tree allowlist source: the release-profile markdown, a profile draft body,
or a separate allowlist file. It also does not say who approves that document
before the build (PROFILE-R1/R2 are outside TRUST-R2 per
`ADR007_TRUST_R2_RECEIPT.md`, "Not covered").

- **Files:** new `scripts/generate-release-allowlist.mjs` (+ `.test.mjs`); a new
  allowlist JSON at a location decided by OPEN-5; `backend/package.json` (a build
  script that passes it); `.github/workflows/*` (the freshness gate);
  `backend/scripts/release-observe.mjs` (default `--allowlist-file` set to the
  committed file).
- **Test that proves it wrong:** `generate-release-allowlist.mjs --check` exits
  non-zero when (a) an enabled row's entry is removed, (b) an entry dependency
  is missing from the closure, or (c) an id is not in the catalogue
  (`ALLOWLIST:UNKNOWN_RELEASE_OPERATION`, the emitter's existing code). Also: a
  built release whose allowlist digest differs from the committed file fails
  the build.
- **Size:** **M** (≈ 300–450 lines including tests).

---

### P3 — Pinned BFF-on build and runtime environment

Route registration is decided from `process.env` when modules are constructed
(`backend/src/auth/auth.module.ts:64-88`). `BFF_WEB_SESSION_ENABLED=true` adds
the BFF controllers (`auth/bff-config.helper.ts:66`). Rows 6, 52 and 53 also
need `BFF_CEREMONIES_ENABLED=true` (`auth/web-ceremonies/ceremony-config.helper.ts:14,26-29`),
which the measured "+7" run did not include. `SWAGGER_EXPORT=true` registers
the ceremony controllers without BFF runtime and changes OpenAPI exposure
(`backend/src/app-setup.ts:198-201`). It must never be set in a serving build.

There is a second gap. The boot identity probe measures the static
`operation-catalogue.json` (`production-boot-probe.helper.ts:81-86,107-110`),
not the routes the live process actually registered. A runtime environment
that differs from the build environment therefore changes the served route set
without changing the catalogue digest bound in the artifact manifest.

Needed:

1. A committed, non-secret build-environment pin: `NODE_ENV=production`,
   `BFF_WEB_SESSION_ENABLED=true`, `BFF_CEREMONIES_ENABLED=true`, and
   `SWAGGER_EXPORT` absent. Key material (`BFF_SESSION_KEYS`,
   `BFF_SESSION_ACTIVE_KEY_ID`, `bff-config.helper.ts:106-107`) is named by
   reference only. It is never pinned or committed.
2. The absence build (P4) runs under exactly this pin.
3. Readiness refuses with a typed finding when the runtime registration
   switches differ from the pin bound in the artifact manifest. ADR:505-506
   already requires that the manifest bind "backend functions/build/runtime
   configuration".

**OPEN-6 (which runtime configuration forms artifact identity).** ADR:505-510
binds "backend functions/build/runtime configuration … and every applicable
configuration/profile-schema digest" but does not list the keys. It also does
not say whether a runtime/build mismatch is a readiness refusal or a manifest
mismatch finding.

- **Files:** a new committed env-pin file (location OPEN with OPEN-5);
  `backend/scripts/emit-release-artifact-observation.mjs` (refuse to observe
  unless it runs under the pin); `backend/src/release-authority/production-boot-probe.helper.ts`
  and `build-artifact-identity.helper.ts` (compare the live switches to the pin,
  or measure the live router, see P4); `backend/src/auth/auth.module.ts` stays
  unchanged.
- **Test that proves it wrong:** (a) `release-observe` under the pin reports
  `ROUTE:MISSING` = 0 for the four `auth.bff.*` ids. The measured baseline
  without the pin has 4 missing (measurement §2). (b) With a disposable-key
  boot, an artifact observed with BFF on, booted with
  `BFF_WEB_SESSION_ENABLED=false`, must refuse readiness with a typed finding.
  Today it installs, because the probe reads only the static file.
- **Size:** **S–M** (≈ 120–250 lines).

---

### P4 — Absence build: only allowlisted routes registered and published

Today the artifact registers 3193 routes and publishes 3156 OpenAPI paths
whatever the allowlist. The only narrowing is runtime metadata deletion
(`backend/src/release-catalogue/adr007-release-exclusion.helper.ts:28-72`). It
is driven by `RELEASE_BUILD_ALLOWLIST_JSON`, and the preview artifact
(`backend/src/release-artifact/release-artifact.builder.ts`) does not even apply
it (measurement §4.2). ADR:497-500 forbids treating runtime denial as a
substitute ("an artifact that satisfies the allowlist by denying compiled
routes at runtime fails the release gate"). ADR:959-964 (AC-006) makes route
set = OpenAPI set = allowlist the concrete failing observation.

Needed:

1. A build that compiles a release module graph containing only allowlisted
   controllers. The 1038 FULLY_OUT controllers drop at module level. The 19
   MIXED controllers need handler-level absence, either by splitting each
   controller so that every controller is FULLY_IN or FULLY_OUT, or by a
   generated release controller set. Splitting is the cleaner path and also
   fits the 150-line controller cap.
2. The shipped `operation-catalogue.json` (the file the boot probe digests) must
   be the release catalogue. Today it is the 3296-operation source inventory,
   including 67 `unclassified` Edge entries. ADR:512-516 requires that
   `UNCLASSIFIED` "can never be compiled into a release artifact".
3. OpenAPI and the generated clients for the release are produced from the
   narrowed graph (ADR:490-492: absent "from deployable controllers,
   OpenAPI/generated SDK discovery and the executable catalogue").
4. The 37 routes that are registered but missing from OpenAPI (measurement §5)
   must each be either in the allowlist **and** published, or absent. The ADR's
   exact-equality rule (ADR:492-493) decides this, so `@ApiExcludeController` on
   an enabled internal route is a release-gate failure.
5. `release:observe` runs in CI against the built release entry, with the P2
   allowlist under the P3 pin, and must print `admitted=true`.

- **Files:** `backend/src/release-artifact/*` (builder, graph, OpenAPI);
  `backend/src/release-catalogue/adr007-release-build.helper.ts`;
  `backend/src/release-catalogue/adr007-release-exclusion.helper.ts` (kept as
  defence in depth only); the 19 MIXED controllers (split); `scripts/generate-operation-catalogue.mjs`
  (a `--release` mode that emits the narrowed catalogue);
  `backend/package.json` (a `build:release` script); `nest-cli.json` /
  `backend/vercel.json` (the release entry is what is deployed); CI workflow.
- **Test that proves it wrong:** `node backend/scripts/release-observe.mjs
  --allowlist-file <P2 file>` on the release build must print
  `registered_routes=<N> openapi_paths=<N> findings=0 admitted=true` with N equal
  to the allowlist's HTTP binding count. Today it prints `registered_routes=3193
  openapi_paths=3156 findings=6229 admitted=false`. For a mutation proof, add one
  non-allowlisted `@Get` to an included controller: the build must fail with
  `ROUTE:EXTRA`. Also: the boot probe's catalogue id count equals the allowlist
  plus control-plane ids, and `unclassified` = 0.
- **Size:** **XL** (≈ 1500–3000 lines). The MIXED-controller splits dominate
  (19 controllers), together with the release module graph and the CI wiring.
  Highest technical risk of any piece.

---

### P5 — Control plane: route→id binding, gate class, ControlAuthority binding

Three gaps stack here.

1. **The route→id binding (P2-A9).** The gate derives
   `backend:POST /api/v1/release-authority/manifests/admit-artifact`
   (`release-authority-gate.service.ts:66-69`). The boot-policy control list
   names `control-plane:release-authority.admit-artifact`
   (`release-authority.types.ts:39`). Nothing maps one to the other: the only
   uses of `control-plane:` ids outside the verifier are idempotency-key inputs
   (`release-authority-transition.helper.ts:97`,
   `release-authority-control-document.helper.ts:108,113`). The five legacy
   `release.control.*` entries bind `/release-control/*`.
2. **The gate class.** `decideAdmission` admits only operations that a trusted
   `STAGED`/`ENABLED` profile manifest enables (`release-authority-decision.helper.ts:74-84`).
   But manifest admission refuses any control-plane id inside a profile
   (`manifest-admission.helper.ts:393-397`, `CONTROL_PLANE_OPERATION_IN_PROFILE`).
   The control-plane routes can therefore never be admitted, and the first
   manifest can never be submitted. That is a bootstrap deadlock. ADR:406-407
   decides the direction: "The corresponding control-plane operations are
   authenticated under their exact boot-policy class; they are not
   tenant-profile operations". What is missing is a gate branch that admits an
   operation in the verified policy's `control_plane_operations` list by its
   boot-policy class, with no manifest lookup.
3. **ControlAuthority binding.** `RELEASE_AUTHORITY_CONTROL_AUTHORITY` is bound
   to `uninstalledControlAuthority()`, whose `session()` and `context()` both
   resolve `null` (`release-authority-control.providers.ts:24-41`). Every control
   call therefore refuses `OPERATOR_SESSION_REQUIRED`
   (`release-authority-control.service.ts:40-50`). The adapter needs: `session(ref)`
   resolving a live server-owned BFF session with MFA step-up, CSRF verified,
   rate limit, the `owner`/`platform_operator` flags from durable grants, and an
   idempotency key bound to the evidence digest (D-CP-2, ADR:192-197); and
   `context()` returning `AdmissionContext` from the **installed**
   `RELEASE_AUTHORITY_BOOT` source only. The provider comment says the
   elevation-purpose catalogue "has no release-authority purpose yet"
   (`release-authority-control.providers.ts:15-17`).
4. **Missing routes.** The service implements `changeCohort` and `revokeKey`
   (`release-authority-control.service.ts:64-81`), but the controller has five
   routes and no route for either (`release-authority-control.controller.ts:64,83,102,120,138`).
   The controller is exactly 150 lines, the cap, so the new routes need a
   second controller.

**OPEN-7 (HTTP binding of each control-plane id, and the legacy surface).**
ADR:91-92: "The table is a proposed closed semantic catalogue, not evidence of
implemented endpoints or approval to install a boot policy." No ADR row names a
route for any `control-plane:release-authority.*` id (P2-A9 §2.1). The ADR also
does not say whether `/api/v1/release-control/*` is retired, which would remove
its five ids, or kept, which would leave a second control surface. ADR:153-156
forbids separately catalogued internal steps, and D-CP-6 (ADR:216-219) forbids
an audit-browsing endpoint, so `release.control.list_receipts` cannot simply be
rebound.

**OPEN-8 (what makes a principal `owner` / `platform_operator`).** ADR:96-98:
"Authentication details not settled by those sources remain blocked by the
decision list below, not defaulted to an operator session." D-CP-2 requires an
"authenticated platform-operator session" with "MFA step-up, CSRF on the BFF
channel, rate limit". The ADR does not name the durable grant or the
elevation purpose that sets `OperatorSession.owner` and `.platform_operator`.

- **Files:** `backend/src/release-authority/release-authority-decision.helper.ts`
  and `release-authority-gate.service.ts` (control-plane class branch, under the
  200-line service cap); a new `release-authority-control-binding.helper.ts`
  (exact route→`control-plane:` id map, closed and exact-match);
  `release-authority-control.providers.ts` (installed adapter);
  a new `release-authority-control-authority.helper.ts` (session/context
  resolution); a new `release-authority-cohort-key.controller.ts`
  (`change-cohort`, `revoke-key`); the elevation-purpose catalogue under
  `backend/src/auth/`; `release-catalogue.entries.ts` (control-plane entries, or
  removal of the legacy ones, per OPEN-7); `backend/openapi.json` and the
  generated clients, through `swagger:export` and the pinned generators only.
- **Test that proves it wrong:** (a) A policy that lists the nine control ids,
  with no profile manifest, must let `POST …/manifests/admit-artifact` from a
  stepped-up owner BFF session reach the service. Today it is refused at R6
  (`NOT_ENABLED`). (b) The same call without MFA step-up, with a Bearer
  credential, or from a non-owner gets the typed refusals
  `OPERATOR_SESSION_REQUIRED` / `OWNER_REQUIRED`. (c) A profile manifest that
  lists a control id is still refused `CONTROL_PLANE_OPERATION_IN_PROFILE`.
  (d) With the boot source uninstalled, every control route still answers 503.
  (e) A route not in the binding map is never admitted through the
  control-plane class (no prefix match).
- **Size:** **L** (≈ 700–1100 lines including tests). Blocked on OPEN-7 and
  OPEN-8 for the binding map and the session flags.

---

### P6 — Execution adapters for the classes stage two cannot resolve

`buildExecutionRegistry` declares only `BUSINESS_HTTP` entries with TENANT or
SCHOOL scope (`release-authority-execution-registry.helper.ts:37-38,41-51,171-172`).
`resolveExecutionBoundary` refuses any handler without a definition
(`release-authority-execution-boundary.helper.ts:53-54`), and
`completeAdmission` turns that into `EXECUTION_IDENTITY_UNRESOLVED`
(`release-authority-gate.service.ts:102-106`). So even with a fully installed
boot and an enabled manifest, the following answer 503: login, refresh and
logout (`AUTHENTICATION_BFF`/`PRE_PRINCIPAL`), `/contact` and version check
(`PUBLIC`), the two provider callbacks, the reconciliation read, every
`RELEASE_CONTROL` route, and the platform-operator rows 1–3. Nobody could sign
in. Only the BFF channel has a surface/channel pair
(`release-authority-execution-registry.helper.ts:59-64`). That is acceptable for
a portal-only R0, but every enabled op must name `BFF_SESSION` (ADR:554-556).

ADR:723-732 closes the `PRE_PRINCIPAL` set ("recovery request and complete,
setup complete, invitation preview and accept, plus sign-in, refresh, revoke
and version check"). ADR:718-721 requires per-class authentication. These parts
are decided.

**OPEN-9 (platform-operator scope).** ADR:697-699 admits "only `PUBLICATION`
scope until stage two exists" and models only `TENANT(tenant_id)` /
`SCHOOL(tenant_id, leaf_school_id)` at stage two (ADR:705-706). The ADR has no
scope kind for an operator acting on a tenant from outside it (provision,
restrict, activate subscription: rows 1–3).

- **Files:** `backend/src/release-authority/release-authority-execution-registry.helper.ts`
  (already 227 lines; extract per-class resolvers into new
  `release-authority-execution-*.helper.ts` files);
  `release-authority-execution-boundary.helper.ts`; `release-authority.types.ts`
  (scope kind, if OPEN-9 adds one).
- **Test that proves it wrong:** in a restricted runtime with an installed
  disposable-key boot and an enabled manifest that lists
  `backend:POST /api/v1/auth/web-session/login`, a login request must reach the
  handler. Today it is refused `EXECUTION_IDENTITY_UNRESOLVED` at stage two.
  Negative cases: a `PRE_PRINCIPAL` op whose body carries a tenant or school id
  fails admission (ADR:731-732); a Bearer request to a BFF-only op answers the
  registered 503 (AC-006, ADR:956-957).
- **Size:** **M–L** (≈ 500–900 lines including tests).

---

### P7 — One runtime admission store (the feature-39 guard)

After the ADR-007 gate admits, `ReleaseOperationGuard`
(`backend/src/common/guards/release-operation.guard.ts`, global at
`app.module.ts:424`) asks `ReleaseCatalogueAdmissionService`. That service
returns an empty set while `PRODUCTION_ADMISSION_ACCEPTED` is `false`
(`release-catalogue-admission.service.ts:34`;
`release-control/release-control-runtime.helper.ts:48`). It also reads the
**legacy** `release_control_state` / `release_profile_manifests` tables, not the
ADR-007 store (`release-catalogue-admission.service.ts:49-63`), and keeps a
5-second positive cache (`:24-26,35-36`). That cache contradicts ADR:736-738:
"For V1 no positive authorization decision is cached across protected
boundaries".

**OPEN-10 (which store is authoritative).** ADR:734 refers to a single row:
"The authoritative durable activation row lives in shared storage". It does not
mention the feature-39 store or guard, and it does not say whether that guard
is retired, re-pointed at `ReleaseAuthorityStore`, or kept as defence in depth
only (ADR:497-498).

- **Files:** `backend/src/release-catalogue/release-catalogue-admission.service.ts`;
  `backend/src/common/guards/release-operation.guard.ts`;
  `backend/src/release-control/release-control-runtime.helper.ts` (the
  constant). Do not flip it to `true` as a shortcut: that would make the legacy
  store a second authority.
- **Test that proves it wrong:** an op admitted by the ADR-007 gate in a
  restricted runtime reaches its handler. Today the second guard answers 404
  `RELEASE.OPERATION.DISABLED`. A revocation of the ADR-007 manifest denies
  that op on the very next request: today the legacy cache can serve for up to
  `REFRESH_MS` = 5000 ms.
- **Size:** **S–M** (≈ 150–300 lines), once OPEN-10 is answered.

---

### P8 — Signed boot-policy / receipt inputs the runtime reads, and owner acts

These are the inputs the loader and probe read, by environment variable name.
No secret value is read or named here. "Owner signature" means a signature the
owner makes on a hardware token (ADR:390-392). No agent produces it, and this
plan does not.

| Input | Read at | What it is | Owner signature? |
| --- | --- | --- | --- |
| `BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE`, `…_BOOT_POLICY_DIGEST` | `production-boot-policy.loader.ts:157-172` | Boot-policy bytes (keys, quorum, targets, nine control ids, TCB) and their external pin | **No signature on the bytes themselves.** They are authenticated by the pin plus the receipt below. Authoring the policy and installing it in a protected way is an owner act (BR-23, ADR:1113). |
| `BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE`, `…_BOOT_RECEIPT_DIGEST` | `boot-installation-inputs.helper.ts:24-41` | `brightpath.release-boot-installation-receipt.v1` | **Yes: owner, with the boot-root key (`RECOVERY_ROOT`, T1/T2), exactly one signature** (BR-2, BR-3, ADR:1076-1077). This is the AC-012 boot-installation receipt (BR-24). |
| `BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID`, `…_BOOT_ROOT_PUBLIC_KEY` | `boot-installation-inputs.helper.ts:48-57` | Root public key, installed separately (D-AC12-1) | No signature. Comes from the owner custody ceremony (BR-22) and is installed by the owner (BR-23). Public material only. |
| `BRIGHTPATH_PRODUCTION_BUILD_PROVENANCE_FILE` | `production-boot-probe.helper.ts:111-115` | Build-provenance document for the running build | **No.** CI produces it unsigned (RC-1, ADR:73). It must be protected and read-only (`BOOT_BUILD_PROVENANCE_WRITABLE`). |
| `BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE` | `production-boot-probe.helper.ts:146-155`, `build-artifact-identity.helper.ts:100-132` | Admitted artifact manifest binding the P4 catalogue digest, the target and the provenance digest | **Yes: owner as release-approver (T3)**, satisfying the policy's `ADMIT_ARTIFACT` quorum (code role `ARTIFACT_SIGNER`, `release-authority.types.ts:61`; ADR:358). |
| `VERCEL_PROJECT_ID` + `VERCEL_ENV` (or `BRIGHTPATH_SELF_HOSTED_INSTANCE_ID` + `BRIGHTPATH_RELEASE_ENVIRONMENT`) | `release-authority-gate.helper.ts:98-114` | Deployment-target identity | No signature. The platform sets it; the owner names the real identity bound in the policy (BR-23). |
| `backend/operation-catalogue.json` (shipped) | `production-boot-probe.helper.ts:81-86` | Catalogue whose digest the probe recomputes | No signature. It is computed, and must be the P4 release catalogue. |
| Durable `release_authority_boot_installations` row | migration `20261122190000_release_authority_boot_installations.sql`; recorder via `installProductionBoot` | Anti-rollback version | No signature. The loader writes it in one serializable transaction (D-AC12-5). |

Staging variables (`RELEASE_BOOT_POLICY_FILE`, `…_SHA256`,
`RELEASE_PROFILE_MANIFEST_FILE`, `RELEASE_ENVIRONMENT_ID`) make a restricted
runtime throw (`production-boot-policy.loader.ts:57-62,151-156`). They are not
a path to production.

An installed boot source alone still serves nothing (BR-17, ADR:1101). Through
the P5 control plane, these must follow:

| Act | Through | Owner signature? |
| --- | --- | --- |
| PROFILE-R1 / PROFILE-R2 approval of the profile | owner receipt documents | **Yes, owner.** Outside TRUST-R2 ("Not covered"). |
| Admit the profile manifest | `POST …/release-authority/manifests/admit-profile` | **Yes: owner as release-approver (T3)**, `ADMIT_PROFILE` quorum (code role `PROFILE_SIGNER`, `release-authority.types.ts:62`), plus the owner's stepped-up operator session (D-CP-2) |
| `DISABLED → STAGED` for the first-school cohort (the production go-live, D10-8(b)) | `POST …/manifests/transitions` | **Yes: an owner live-activation receipt** in the form of an owner-authored Verified signed commit (ADR:582-602), and the owner's runtime transition |
| Record the cohort membership | `change-cohort` (route missing, P5) | **Yes: root-class signature** when the change widens authority (D-CP-8, ADR:229-232) |
| Every `STAGED → ENABLED` | `transitions` | **Yes, its own owner receipt** (RC-7, ADR:1002-1005) |

These acts need an owner signature, and no session may perform them: the
boot-installation receipt (root key), the artifact manifest (T3), the profile
manifest (T3), each activation receipt (owner-authored signed commit), and a
widening cohort-change document (root class). The custody ceremony and the
protected installation of the public root material, policy digest and receipt
are owner acts that need no signature on a document (BR-22, BR-23).

- **Files (engineering side only):** none under `backend/src` beyond P3–P5. Add
  a runbook section under `docs/ops/` that lists the inputs above. The owner
  ceremony itself is not a file change.
- **Test that proves it wrong:** a restricted-runtime end-to-end test with
  **disposable staging-only keys** (permitted by TRUST-R2 item 4; it never
  satisfies AC-012). Boot with all inputs above, admit an artifact and a
  profile through the control plane, transition to `STAGED` for a test cohort,
  then: one enabled `BUSINESS_HTTP` op from a cohort member returns 2xx; one
  op not enabled returns the registered 503; the probes still return 200.
  Change any single input byte and readiness fails with the matching
  `BOOT_*`/`BOOT_RECEIPT_*` finding, which the existing
  `release-auth-ac-012.production-boot-wiring.spec.ts` already partly covers for
  the loader alone. No such serve test exists today. `release-auth-envelope-e2e.spec.ts`
  and `release-auth-ac-006-007.gate.spec.ts` assert the deny side.
- **Size:** **M** for the test and runbook (≈ 300–500 lines). The owner acts
  are not sizable as engineering work.

## 4. OPEN items (ADR text does not decide)

| Id | Question | Closest ADR text |
| --- | --- | --- |
| OPEN-1 | Which catalogue (`backend:<binding>` inventory or typed `catalogue_operation_id` entries) is "the build catalogue" whose ids form the allowlist | ADR:313-314 "identifies one immutable operation **type** in the build catalogue and release allowlist" |
| OPEN-2 | May one entry bind several profile rows (login serves rows 5 and 7)? | ADR:482-483 "maps each ID to an atomic product requirement and acceptance set" |
| OPEN-3 | Is attendance capture (row 25) its own operation or part of the commit? | ADR:474-475 "only when their authentication, scope, canonical input and effect semantics are identical" |
| OPEN-4 | Is the audit write (row 44) a catalogued child effect? | ADR:477-479 "references distinct child operation nodes" |
| OPEN-5 | Which in-tree document is the pre-manifest allowlist source, and who approves it before the build? | ADR:494 "the build removes every operation no enabled profile declares"; ADR:543-544 "references exactly one admitted compatible artifact manifest" |
| OPEN-6 | Which runtime-configuration keys belong to artifact identity, and how is drift refused? | ADR:506 "backend functions/build/runtime configuration" |
| OPEN-7 | HTTP route for each `control-plane:release-authority.*` id; the fate of `/release-control/*` | ADR:91-92 "not evidence of implemented endpoints" |
| OPEN-8 | Which durable grant / elevation purpose makes an operator session `owner` / `platform_operator` | ADR:96-98 "remain blocked by the decision list below, not defaulted to an operator session" |
| OPEN-9 | Scope kind for platform-operator operations on a tenant (rows 1–3) | ADR:705-706 "the exact TENANT(tenant_id) or SCHOOL(tenant_id, leaf_school_id) scope" |
| OPEN-10 | Retire, re-point or keep the feature-39 admission store and guard | ADR:734 "The authoritative durable activation row lives in shared storage" |
| (artifact location) | Where the artifact manifest lives in a build. The code already records this gap: "the ADR does not settle where it lives in a build" (`build-artifact-identity.helper.ts:8-9`) | ADR:505 "The signed artifact manifest binds the complete immutable deployable set" |

## 5. Size roll-up (estimates)

| Piece | Size | Blocked on |
| --- | --- | --- |
| P1 catalogue entries | L–XL | OPEN-1, OPEN-2, OPEN-3, OPEN-4; register binding choice for rows 1, 3, 16, 22, 41, 46 |
| P2 allowlist source + build step | M | OPEN-1, OPEN-5, P1 |
| P3 pinned BFF-on env | S–M | OPEN-6 |
| P4 absence build | XL | P2, P3 |
| P5 control plane + ControlAuthority | L | OPEN-7, OPEN-8 |
| P6 execution adapters | M–L | OPEN-9 (rows 1–3 only) |
| P7 single runtime store | S–M | OPEN-10 |
| P8 signed inputs + owner acts | M (engineering); owner acts unsized | P4, P5; owner custody ceremony, PROFILE-R1/R2, AC-012 receipt |

## 6. What this plan does not establish

- It changes no code and proves no behaviour. Every test named above is a
  proposal.
- Backend Jest specs could not run in this checkout:
  `npx jest --maxWorkers=3 src/release-authority/release-auth-ac-006-007.gate.spec.ts`
  failed with `Cannot find module 'tslib' from 'release-authority/release-auth-ac-006-007.gate.spec.ts'`.
  No test result is claimed.
- Candidate bindings in P1 come from path matching against the generated
  inventory. Whether each route implements its row's acceptance criteria was
  not checked.
- It neither signs nor installs anything, and it does not edit ADR-007 or any
  owner-decision file.
