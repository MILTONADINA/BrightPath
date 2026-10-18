# Release authority: minimal sound route to a controlled first-school release

- **Status:** working plan, recorded 2026-10-07 (America/Chicago) by LANE-RELEASE.
  It is not evidence that release authority exists, not a release profile and
  not an approval. [ADR-007](../architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md)
  stays `Proposed` and unamended. Under `INV-AUTHZ-028`, runtime-envelope
  evidence stays `OPEN` until every condition in that clause has independent
  evidence for the exact artifact and environment.
- **Launch census items:** LB-09 (runtime envelope), LB-10 (owner trust
  decisions; packet in
  [`owner-decisions/LB-10-RELEASE-TRUST.md`](owner-decisions/LB-10-RELEASE-TRUST.md)),
  LB-11 (identifier and error registry), LB-12 server side (operation
  discovery).
- **Owner decisions in force:** D3 (portal-only first cohort; controlled release
  before global convergence C1; Supabase staging at the launch-candidate stage,
  target 2026-11-28; production cutover target 2026-12-12; ADR-007 unamended
  until the 2026-11-15 checkpoint) and D6 (the controlled release needs semantic
  approval of its enabled rows only).
- **Amendment dependence:** this plan's scope and estimates rely on three
  readings that ADR-007 does not state today: amendments A1, A2 and A4 in
  [`owner-decisions/ADR-007-AMENDMENT-PROPOSAL.md`](owner-decisions/ADR-007-AMENDMENT-PROPOSAL.md).
  Owner decision D3.5 keeps ADR-007 unamended until the 2026-11-15 checkpoint,
  so nobody has approved them. §4.1 maps each reduction to its amendment and
  prices the literal reading. **The 2026-11-28 and 2026-12-12 dates are
  conditional on those decisions.**

## 1. Why this is the long pole

`ReleaseAdmissionGuard` (`backend/src/common/guards/release-admission.guard.ts`)
is the first global NestJS guard (`backend/src/app.module.ts`). It returns `503
RELEASE_AUTHORITY_UNAVAILABLE` for every handler except the two marked health
probes whenever `NODE_ENV=production`, `VERCEL=1` or any `VERCEL_ENV` is set.
That covers production, every Vercel preview and the 2026-11-28 staging
candidate. Every Supabase Edge entrypoint is contained the same way by
`supabase/functions/_shared/release-contained-serve.ts`. The containment is
correct and deliberately has no environment switch, so no staging or production
candidate can serve product traffic until the ADR-007 envelope exists and an
owner-approved profile enables a named set of operations.

This containment exists in source on the carrier branch only. Neither
`origin/main` (`99a57b27b`) nor `origin/dev` (`cc8ea7137`) contains
`ReleaseAdmissionGuard`, so every production backend deployment built so far
predates it and serves the full API. That matters for rollback (LB-10 D10-6).

The containment is not the obstacle. The obstacle is that no part of the
envelope exists: no operation catalogue, no `catalogue_operation_id` anywhere in
`backend/src`, no boot policy, no manifest schema, no selector, no durable fence
and no transition engine.

## 2. Measured surface (base `e75af030d`)

Measured with a TypeScript AST walk of `backend/src` (non-spec files) and
`backend/openapi.json`. The committed generator
(`scripts/release-authority/operation-catalogue.mjs`) replaces these numbers
with its own output once it lands.

| Executable surface | Count | Notes |
| --- | ---: | --- |
| Nest controller classes | 479 | All class names unique; no inherited routes |
| HTTP route handlers | 1,738 | Every `Class.method` unique, so the binding key is unambiguous |
| ...published in OpenAPI | 1,728 | 1,396 paths, 98 tags, 851 schemas |
| ...excluded from OpenAPI | 10 | 8 controllers: 5 cron, 1 auth hook, 2 provider settlement. OpenAPI alone is therefore not a complete inventory |
| HTTP handlers by method | GET 924, POST 550, PATCH 145, DELETE 105, PUT 14 | 814 mutating by method; a GET can still have effects |
| Authentication class (derived from guards and decorators) | user session 1,708; public 17; cron secret 5; service-role bearer 4; auth-hook secret 1; release probe 2; unresolved 1 | The unresolved handler is `AppController.getHello` (`GET /api/v1`): no guard and no `@Public()` marker |
| Supabase Edge entrypoints | 67 | Independently deployed Deno artifacts; all contained by `release-contained-serve` |
| Vercel crons (`backend/vercel.json`) | 5 | Each calls one cron-secret HTTP route; `feature/d3-file-lifecycle` adds a file-scan cron |
| Queue job types | 8 | Queues email (3 jobs), report (2), sms (2), import (1); dispatched by the drain cron |
| Startup provider mutation | 1 | Meilisearch index bootstrap; already fenced by `isReleaseRestrictedRuntime` |
| Scheduled GitHub workflows | 1 | `backup-database.yml` (pg_dump). Operator tooling outside the runtime artifact, so not a catalogue operation |

Total catalogue nodes at base: 1,738 + 67 + 5 + 8 + 1 = **1,819**.

## 3. The route in one paragraph

Catalogue everything, enable little. Every executable entry point gets a
generated catalogue entry whose default availability class is `DISABLED`: no
profile can enable it until it carries reviewed semantic metadata. Unknown means
refused. The first-school profile is a portal-only, NestJS-only profile. It
enables only the HTTP operations that LB-05 names and LB-06 approves. It enables
no Edge entrypoint, no provider initiation or callback (manual payment recording
only), and no file byte capability unless D3-FILE supplies the AC-008 evidence
for exactly those operations. "Portal-only" is a property of that operation
choice, not something the envelope enforces. The manifest has no surface or
channel dimension, so an enabled HTTP operation is reachable by any client the
authentication guards accept, including a direct Bearer client (§5.2). The
envelope ships as code that stays locked in deployed runtimes until four things
are true:

- ADR-007 is accepted with the LB-10 receipts;
- stage two, the durable fence and the transition engine pass their
  adversarial suites;
- the readiness check sees the stage-two boundary; and
- profiles signed under the owner's trust root are admitted and activated in
  the order of §7.

Until then, every deployed runtime keeps today's exact 503 behavior.

## 4. Why the minimal route is still sound

Each simplification removes scope without adding an allow path:

1. **Semantic metadata is required per enabled operation, not per catalogued
   operation.** The build and the freshness gate require a total catalogue: one
   entry per executable binding, generated from code, with nothing missing,
   duplicated or orphaned. Full semantic metadata (atomic requirement and
   acceptance binding, scope kind, data class, effect cardinality, identifier
   policy, error codes) is enforced when a profile is admitted, for exactly the
   operations that profile enables. An operation with `UNCLASSIFIED` metadata
   cannot be enabled. This matches D6 and avoids classifying about 1,800
   operations before the first school. ADR-007 §3 says missing metadata fails
   the build. The plan reads "missing" as "no catalogue entry" and makes
   `UNCLASSIFIED` an explicit non-enableable value. That reading is amendment
   A2, and ADR-007 as written does not state it; §4.1 prices the literal
   reading.
2. **No Edge envelope in the first profile.** Edge functions stay behind
   `release-contained-serve`, which returns 503 before CORS, authentication,
   body parsing, database or provider work. They are catalogued as `DISABLED`.
   Profile admission refuses any Edge operation until an Edge-side verifier
   exists. Recording Edge as `N/A` in the artifact manifest is amendment A4
   (§4.1).
3. **No provider effects in the first profile.** Payments are recorded manually
   (OWNER-FINANCE-001; G-66 keeps M-Pesa, MTN, Airtel and Stripe out). Provider
   callbacks stay disabled, and admission refuses every authentication class
   outside its closed allowlist, including the auth-hook and settlement
   callbacks. Under amendment A1, AC-009 therefore reduces to proving that the
   disabled callback routes are denied before any work. Under the literal
   reading, the full AC-009 suite applies (§4.1).
4. **Portal-only coexistence.** With one web client and no native artifact,
   amendment A1 limits AC-011 to the web client's compatibility window and the
   ADR-004 provenance receipts. The literal reading also needs the native
   coexistence tests (§4.1).
5. **Two-stage evaluation, not a weaker order.** The release guard runs before
   authentication, so it cannot see the tenant or school. Stage one (the global
   guard) admits an operation only when the operation is catalogued, the
   activation lock is open, the boot policy verifies and a selectable manifest
   enables the operation for the deployment's publication context. Stage two (a
   post-authentication boundary) recomputes the exact `TENANT` or `SCHOOL`
   selection, including staged cohort membership, and rechecks the durable
   fence. It runs before the handler and again before the first response byte.
   Until stage two exists, stage one admits only `PUBLICATION`-scope
   operations, under any manifest, staged cohort or not. Two things enforce
   this. `release-envelope.service.ts` denies the rest with
   `REQUIRES_PRINCIPAL_SCOPE`. The readiness check refuses an open lock unless
   `ReleaseStageTwoInterceptor` exists in
   `backend/src/release-authority/release-stage-two.interceptor.ts`, is
   registered as `APP_INTERCEPTOR` and defines `recheckFenceBeforeFirstByte`.
   This keeps ADR-007 §7's conjunction intact while honoring Nest's guard order.
   Stage one selects with no cohort, because the pre-authentication context
   carries none. A `STAGED` manifest is therefore never selected for a
   pre-authentication operation, which shapes the activation order in §7.

### 4.1 Readings this plan relies on, and the cost of the literal reading

These readings are proposals until the owner decides them at the 2026-11-15
checkpoint. If the owner keeps a literal reading, its cost adds to the NEXT
range in §5. Estimates are focused engineer-days with stated confidence.

| Reduction this plan takes | Amendment | Literal reading of ADR-007 | Extra engineer-days (confidence) | Date impact if kept literal |
| --- | --- | --- | --- | --- |
| Semantic metadata only for enabled operations (§4 item 1) | A2 | All 1,820 catalogue nodes need atomic requirement and acceptance bindings, scope kind, data class, effect and identifier metadata before the build passes | 15–35 for the engineering metadata at 50–120 operations a day (low). The requirement bindings need Blueprint reconciliation, which D6 does not require for the controlled release | 2026-11-28 and 2026-12-12 are not reachable by one lane. In practice the controlled release waits for global semantic work |
| AC-009 reduced to a denial proof (§4 item 3); AC-008 at 0 when no file operation is enabled (§5) | A1 | Full provider-callback suite (forged, replayed, wrong-account, cross-tenant and ambiguous callbacks; late-outcome mapping) and the byte-capability suite, whether or not anything is enabled | 3–8 (medium), as estimated in A1 | 2026-11-28 slips unless the work fits inside the NEXT range's slack |
| AC-011 limited to the web window (§4 item 4) | A1 | Old/new native client coexistence across server, schema and profile states | 3–6 (low). It also needs an Android artifact, and the first cohort has none (D3.6) | Likely blocks 2026-12-12 |
| Edge recorded `N/A` in the artifact manifest (§5 table, §10 row) | A4 | Edge artifact digests bound into the artifact manifest, with an Edge-side verifier and fence | 4–6 (medium), plus owner redeploy receipts for every Edge function | About one week on 2026-11-28 |
| **All four kept literal** | | | **25–55 on top of the NEXT range** | **Both dates move** |

## 5. Components, acceptance criteria and status

Status values: **NOW** is built in this lane behind the lock; **NEXT** can be
built and proved locally (Docker or Postgres) before any owner decision; **OWNER**
needs an LB-10 or LB-05/LB-06 decision first. Sizes are focused engineer-days.
They are estimates with stated confidence, not commitments.

| ADR-007 component | Work | AC | Status | Size (confidence) |
| --- | --- | --- | --- | --- |
| §1 identifiers, §3 catalogue (inventory) | Generator over Nest controllers (AST), Edge entrypoints, Vercel crons, queue processors and startup effects; committed generated catalogue; freshness and totality gate; cross-check against OpenAPI operation IDs; append-only issued-ID ledger and retired list, reconciled in `--check` against git | AC-001 (partial: the inventory) | NOW | 2–3 (high) |
| §3 catalogue (effect graph) | Parent-to-child edges from every enqueuing handler to its queue jobs (email, SMS, report, import); outbound provider effects inside handlers (SMS, email, payment initiation) as catalogue nodes; alias-equivalence and multi-effect graph proofs. Today only the drain route links to queue jobs. Until the queue gate exists, an enabled operation that enqueues email or SMS enqueues but never delivers, because admission refuses the drain route (its queue children cannot be enabled) | AC-001 (the rest) | NEXT | 3–5 (medium) |
| §1 identifiers, LB-11 | Typed identifier taxonomy, SECURITY_SPEC §4 error envelope schema, error-code registry, per-operation effect and identifier declarations keyed by the catalogue; admission refuses an enabled operation without them | AC-001, AC-010 | NOW (skeleton); per-operation content is OWNER (LB-06, OWNER-API-001) | 1–2 (high) + 0.5–1 per 20 effectful operations (medium) |
| §2 boot policy, TCB | Strict boot-policy schema and verifier: Ed25519 keys, signer roles and quorum, environment binding, closed control-plane list. Production source is `NO_TRUST_ROOT` until LB-10 | AC-002, AC-005 | NOW (verifier); provisioning is OWNER | 1–2 (high) + 2–3 provisioning and TCB mutation suite (medium) |
| §4 profile manifest, §5 admission | Strict manifest schema; signatures over a fixed 117-byte statement of the exact bytes' SHA-256; canonical-encoding check rejects duplicate keys; admission findings (unknown field, wrong environment, artifact or catalogue digest, missing dependency, unclassified or undeclared operation, Edge operation, authentication outside the closed allowlist, window, sequence, quorum) | AC-003, AC-004 (inputs) | NOW (pure); immutable admission receipts NEXT | 2 (high) + 1–2 (medium) |
| §5 activation state machine | Exact transition table (pure) | AC-003 | NOW | 0.5 (high) |
| §5 durable CAS engine | Control-plane tables via migration (manifests, activations, append-only transitions and outbox, cohort assignments); SERIALIZABLE compare-and-swap with exclusion constraints; lost-response lookup by intent; terminal states never resurrected | AC-003, AC-004, AC-012 | NEXT | 4–6 (medium) |
| §6 deterministic selection | Pure selector (staged cohort exact match, else exactly one cohort-free enabled manifest, else deny) | AC-004 | NOW (pure); concurrency proofs NEXT | 1 (high) + 1–2 (medium) |
| §7 enforcement, stage one | Global guard consults the envelope: catalogue lookup, lock, boot policy, selection, enabled set and dependency closure, fence | AC-006 (HTTP) | NOW, locked | 1 (high) |
| §7 enforcement, stage two and fence | `ReleaseStageTwoInterceptor` (`APP_INTERCEPTOR`): tenant and school selection, and `recheckFenceBeforeFirstByte` before the handler and before the first byte (the names the readiness rule requires); the per-principal discovery projection during a staged window (§6); queue worker gate in `JobDrainService`; cron as child operations; streaming denied until bounds are declared | AC-006, AC-007 | NEXT | 5–7 (medium), plus 2–3 if the owner picks A7 option (i) |
| §7 cross-instance proof | Two backend processes against one local Postgres: revoke between admission, read, serialization and first byte; the effect and revocation race has exactly one recorded winner | AC-007 | NEXT | 2–3 (medium) |
| §8 byte capabilities | Only for file operations the profile enables (D3-FILE owns the custody model) | AC-008 | OWNER (LB-05 decides whether files are in) | 0 if none enabled; else 3–5 (low) |
| §9 uncertainty | `INDETERMINATE` and `RECONCILE_BEFORE_RETRY` for transitions and enabled effectful operations | AC-010 | NOW (registry); per-operation NEXT | follows LB-11 |
| §10 compatibility, provenance | Web client window; ADR-004 promotion receipts; artifact manifest with `N/A` receipts for absent surfaces | AC-011 | NEXT, with LANE-MERGE and LANE-OPS | 2–3 (medium) |
| Operator tooling | Offline manifest authoring and signing CLI (hardware key), admission receipt, control-plane transition commands, disable-only emergency path | AC-012, BP-RELEASE-RECOVERY-001 | NEXT (test keys); live use is OWNER | 3–5 (medium) |
| Discovery (LB-12 server) | Authenticated, paginated projection of the selected profile's enabled operations; a UX hint, never authority | BP-RELEASE-AC-001, BP-CAPABILITY-AC-001, UX-NAV-AC-001 (server half) | NOW | 1 (high) |
| Owner gate | Immutable receipts for every LB-10 decision; activation approval | AC-012 | OWNER | owner time |

Engineering still open after this lane's NOW work: about 25–42 focused
engineer-days (NEXT rows, excluding byte capabilities), plus LB-06
classification of the enabled operations. That classification scales with the
LB-05 operation count, which is unknown today. These figures assume amendments
A1, A2 and A4. §4.1 adds 25–55 if the owner keeps the literal reading.

### 5.1 Status of the NOW rows (2026-10-07, branch `feature/release-authority`)

| Commit | What landed | Clause |
| --- | --- | --- |
| `1f53600c1` | Generator, gate `[59]` and the committed catalogue (1,819 nodes then; 1,820 with discovery). All 1,728 published handlers match OpenAPI exactly | INV-AUTHZ-031 |
| `1905c3a98` | Identifier taxonomy, error registry (3 emitted codes then), empty operation-contract registry | INV-CONTRACT-029 |
| `c867d495a` | Activation lock, boot-policy and quorum verifier, manifest admission, state machine, selector, production sources, stage-one envelope wired into `ReleaseAdmissionGuard`, readiness-check rules | INV-AUTHZ-032 |
| `5cc3b6274` | `GET /api/v1/release/discovery` with the generation recheck; OpenAPI regenerated | INV-AUTHZ-033 |
| `b19bfe8a7` | Review fix: append-only issued-ID ledger. `--check` now fails an identifier that disappears without retirement, and any ledger or retired entry dropped since HEAD or a committed version. `--bootstrap` is refused once a catalogue was ever committed | INV-AUTHZ-031 |
| `0f862b846` | Review fixes. Admission uses a closed (kind, authentication) allowlist, so the auth-hook callback is refused. Signers sign a fixed 117-byte digest statement. Stage one admits only `PUBLICATION` scope, and discovery lists only that. Envelope failures are the registered 503. The readiness rule ties an open lock to stage two. The error registry gains the three unregistered idempotency codes, plus an emitter scanner | INV-AUTHZ-032, INV-AUTHZ-033, INV-CONTRACT-029 |

Each clause has mutation proofs: the mutated rule fails its suite, and
restoring it passes. In a deployed runtime, behavior is unchanged: every
non-probe operation gets the same synchronous 503.

Known limits:

- **Legacy Dart SDK not regenerated.** The canonical generator resolves
  `analyzer` 14.5.0, which breaks `build_runner` 2.16.1. The failure is
  identical at base `e75af030d`, so `release_api.dart` and its four models must
  be generated once the toolchain is pinned.
  *Update, 2026-10-07 (integration branch `feature/launch-integration`):* with the
  standalone Dart 3.12.2 SDK first on `PATH` (zip checked against its published
  sha256) the canonical script resolves and builds; `--write` produced
  `release_api.dart`, the four `release_discovery_*` models and the three
  registries, and `--check` passes. See `INTEGRATION_REPORT_2026-10-07.md`.
- **Pre-existing readiness failure.** The readiness check fails at base on a
  `PRODUCT_SPEC.md` phrase. That file belongs to LANE-PROFILE.
  *Update, 2026-10-07:* the lane's pending `PRODUCT_SPEC_POSTURE_2026-10-07.patch`
  (`docs/product/pending-bound-edits/`) adds the phrase; applied in a scratch
  worktree of the integration branch, `check-release-authority-readiness.mjs`
  passes. The patch is a bound edit and is not applied on the branch.
- **Governance-protected paths.** The clauses, gates and readiness rules
  (`scripts/`, the invariants spec) need the signed maintenance route when they
  land.

### 5.2 Known limits of what is built

- **No surface or channel dimension.** ADR-007 §4 puts the exact
  surface/channel in the manifest. The schema binds only environment, project,
  commit, catalogue digest and a cohort selector, and stage one sees only the
  handler identity. The envelope therefore cannot enforce "portal-only": an
  enabled operation is reachable by a direct Bearer client the guards accept.
  Either stage two adds a transport class (BFF session cookie or Bearer) to the
  selection context and the manifest names the channels it enables, or the
  owner takes amendment A7.
- **No publication-context selector.** The manifest has no publication host
  or artifact-set digest field, so stage one can select only a cohort-free
  `ENABLED` manifest for pre-authentication traffic (§7, amendment A6).
- **Ledger anchoring in CI.** CI's default checkout is shallow, so in CI only
  HEAD anchors the issued-ID ledger. A full comparison against the pull
  request's base needs a full-history fetch or a protected-path status check.
  That is a LANE-MERGE and owner item.
- **Queue effects.** Admission refuses queue jobs, so the drain route cannot
  be enabled and enqueued email, SMS, report or import jobs do not run in a
  restricted runtime (§5, effect-graph row).
- **Discovery during a staged window.** Discovery answers the 503 while any
  `STAGED` manifest is live, and before stage two only a `PUBLICATION`
  classification lets stage one admit it (§6).
- **Ledger merge rule.** Once commit `b19bfe8a7` lands, any branch that adds or
  renames a handler fails gate `[59]` until it runs `--write`, which appends
  the new identifiers, and retires the removed ones. Two branches that add
  identifiers conflict in `issued-operation-ids.json`. Resolve that conflict by
  union, never by dropping an entry. A full-history check flags a dropped
  entry; a shallow CI checkout may not (LANE-MERGE).

## 6. What stays disabled, and how the lock works

- **Activation lock.** `RELEASE_ENVELOPE_ACTIVATION` is a reviewed source
  constant with the value `LOCKED_PENDING_ADR_007_ACCEPTANCE`.
  `scripts/check-release-authority-readiness.mjs` fails if it changes while
  ADR-007 is `Proposed`. No environment variable reads or writes it. While the
  lock is closed, the envelope's decision in a deployed runtime is always deny.
  The response stays byte-compatible with today's 503.
- **Trust root.** The production boot-policy source is `NO_TRUST_ROOT`. No key is
  trusted (AC-012), so no signature can verify.
- **Fence.** The production fence store is `UNAVAILABLE` until the durable store
  lands. An unavailable fence denies.
- **Stage two.** Until it exists, stage one admits only `PUBLICATION`-scope
  operations, and an open lock fails the readiness check.
- **Development and test.** Unrestricted runtimes keep today's behavior: the
  guard admits. The envelope's admit path is exercised only by tests with
  isolated, in-memory test identities (BP-RELEASE-MANIFEST-001). Private test
  keys are generated per test run and never committed.
- **Discovery.** In a deployed runtime without an admitted profile, the
  discovery operation is itself denied by the guard. In development it answers
  with the typed `NO_PROFILE_SELECTED`, never an empty list that could be read as
  "nothing is available." Two further limits apply in deployed runtimes:
  - Before stage two exists, stage one admits discovery only if LB-06
    classifies it `PUBLICATION`. It sits behind the user-session,
    subscription, MFA and must-change-password guards.
  - While any `STAGED` manifest is live, discovery answers the 503
    (`admittedOperations` returns nothing). Under §7's route that covers the
    whole staging rehearsal and the production first-school window until
    promotion.

  The LB-12 client must treat that 503 as "nothing available" and degrade
  without hiding the sign-in path. Discovery can drive navigation during a
  staged window only after stage two recomputes the projection per principal:
  the staged manifest for cohort members, and the baseline for everyone else.

Unlocking is a reviewed source change. It requires all of these:

- ADR-007 `Accepted`;
- the LB-10 receipts;
- the NEXT rows above, with passing adversarial suites;
- the stage-two boundary the readiness check names; and
- a readiness-check update that ties the lock to those facts.

No single person or variable can open a deployed runtime by configuration.

## 7. Critical path and dates

**Why a publication baseline comes first.** Stage one selects with no cohort.
A `STAGED` manifest is never selected for pre-authentication traffic, so with
only a `STAGED` manifest live every request gets `NO_SELECTABLE_PROFILE`. That
includes all 17 `PUBLIC` handlers (version check, username lookup, passkey
authentication) and, once D3-SESSION lands, the BFF login. The cohort could not
sign in, and a staging rehearsal could exercise no journey.

The order below therefore follows LB-10 D10-9 option (a), the recommended
route. First, an owner-approved, cohort-free `ENABLED` publication baseline
enables only `PUBLICATION`-scope operations. Then the cohort is staged. The
state machine has no `DISABLED → ENABLED` edge, so the baseline passes
through `STAGED`. Nothing selects a cohort-free `STAGED` manifest, so that step
observes nothing; the baseline's observation evidence comes from the local
suites and, for production, from staging. The alternative, option (b), is a
publication-context selector: amendment A6, decided at 2026-11-15. All dates
below are conditional on the amendment decisions in §4.1.

| Date | Must be true | Owner |
| --- | --- | --- |
| 2026-10-24 (target) | LB-05 names the profile's operations, including the `PUBLICATION` set the cohort needs to sign in; LB-06 review starts | LANE-PROFILE, owner |
| 2026-11-01 (target) | LB-10 D10-1 to D10-4 and D10-9 decided, so test keys can be replaced by the real public keys | Owner |
| 2026-11-15 checkpoint | Durable CAS, stage two, fence and cross-instance suites green locally; owner decides amendments A1–A7, priced in §4.1 | LANE-RELEASE, owner |
| 2026-11-28 staging (conditional) | Boot policy provisioned in protected staging configuration. Every LB-10 receipt (D10-1 to D10-9), because AC-012 allows no `ENABLED` manifest before all of them; under route (a) that moves D10-5 and D10-8 ahead of any staged window. Then the staging publication baseline `ENABLED` (`PUBLICATION` operations only), then the internal test cohort `STAGED`. Adversarial suites re-run against staging | LANE-OPS, owner |
| 2026-12-12 cutover (conditional) | Production publication baseline `ENABLED` with its receipts. Then the first school `STAGED`. Promotion to a cohort-free `ENABLED` profile only under D10-3's tenant-census condition | Owner |

The date most at risk is 2026-11-28. It needs D10-1 to D10-4 and D10-9 by
early November, every other LB-10 receipt before staging, and about 25–42
engineer-days of NEXT work in roughly seven weeks, assuming A1, A2 and A4.
That is feasible for one focused lane only if LB-05 keeps the operation set
small, roughly 100–200 HTTP operations. Every additional operation class (files,
providers, native) adds its AC suite.

## 8. Owner decisions this plan needs

Detailed options, costs and a recommendation are in
[`owner-decisions/LB-10-RELEASE-TRUST.md`](owner-decisions/LB-10-RELEASE-TRUST.md):

- signing identities and quorum;
- root and online key custody (hardware token, cloud KMS, HSM);
- exact staged selectors and cohort;
- promotion authority;
- emergency disable and recovery authority, including the break-glass
  rollback floor;
- compromise policy;
- revocation SLO;
- activation approval; and
- the publication-baseline route (D10-9).

The ADR-007 amendments in §4.1 (A1, A2, A4) and A6–A7 are owner decisions for
the 2026-11-15 checkpoint. Separately, LB-05 and LB-06 must name and approve the
enabled operation set, and OWNER-API-001 must settle identifier, retry and
reconciliation semantics for the money or idempotent writes the profile enables.

## 9. What would prove this plan wrong

- A deployed runtime (`NODE_ENV=production`, `VERCEL=1` or any `VERCEL_ENV`)
  answers anything other than today's 503 for a non-probe operation before the
  lock is opened by a reviewed change.
- An executable binding (controller handler, Edge entrypoint, cron, queue job or
  startup effect) exists without a catalogue entry, and the freshness gate still
  passes.
- An identifier disappears without retirement, or a ledger or retired entry is
  dropped since HEAD or a committed version, and gate `[59]` still passes.
- A profile enabling an `UNCLASSIFIED`, Edge, provider or undeclared effectful
  operation is admitted, or one whose (kind, authentication) pair is outside
  the allowlist.
- Stage one admits a `TENANT` or `SCHOOL` operation before stage two exists.
- The pure selector returns a manifest for an ambiguous context, or a caller can
  choose the context through headers, query, token claims or payload.
- Discovery returns operations a selected profile does not enable, or claims an
  unrestricted mode in a deployed runtime.
- Measured LB-05 scope or the NEXT engineering days exceed the window by more
  than the stated ranges. In that case the 2026-11-15 checkpoint must move the
  date or take an amendment; it must never weaken a gate.
