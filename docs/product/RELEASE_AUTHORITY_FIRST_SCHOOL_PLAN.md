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
- **Optional shortening:** proposals for the 2026-11-15 checkpoint are kept
  apart in
  [`owner-decisions/ADR-007-AMENDMENT-PROPOSAL.md`](owner-decisions/ADR-007-AMENDMENT-PROPOSAL.md).
  This plan does not depend on any of them.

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
only), no native transport, and no file byte capability unless D3-FILE supplies
the AC-008 evidence for exactly those operations. The envelope ships as code
that stays locked in deployed runtimes until three things are true: ADR-007 is
accepted with the LB-10 receipts, the durable fence and transition engine pass
their adversarial suites, and a profile signed under the owner's trust root is
admitted and moved through `STAGED` to `ENABLED`. Until then, every deployed
runtime keeps today's exact 503 behavior.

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
   `UNCLASSIFIED` an explicit non-enableable value. If the owner prefers the
   literal reading, amendment A2 in the proposal file records the choice.
2. **No Edge envelope in the first profile.** Edge functions stay behind
   `release-contained-serve`, which returns 503 before CORS, authentication,
   body parsing, database or provider work. They are catalogued as `DISABLED`.
   Profile admission refuses any Edge operation until an Edge-side verifier
   exists.
3. **No provider effects in the first profile.** Payments are recorded manually
   (OWNER-FINANCE-001; G-66 keeps M-Pesa, MTN, Airtel and Stripe out). Provider
   callbacks stay disabled, so AC-009 reduces to proving that disabled callback
   routes are denied before any work.
4. **Portal-only coexistence.** With one web client and no native artifact,
   AC-011 needs only the web client's compatibility window and the ADR-004
   provenance receipts.
5. **Two-stage evaluation, not a weaker order.** The release guard runs before
   authentication, so it cannot see the tenant or school. Stage one (the global
   guard) admits an operation only when the operation is catalogued, the
   activation lock is open, the boot policy verifies and a selectable manifest
   enables the operation for the deployment's publication context. Stage two (a
   post-authentication boundary) recomputes the exact `TENANT` or `SCHOOL`
   selection, including staged cohort membership, and rechecks the durable
   fence. It runs before the handler and again before the first response byte.
   An operation whose scope kind needs stage two is denied while stage two is
   absent. This keeps ADR-007 §7's conjunction intact while honoring Nest's guard
   order.

## 5. Components, acceptance criteria and status

Status values: **NOW** is built in this lane behind the lock; **NEXT** can be
built and proved locally (Docker or Postgres) before any owner decision; **OWNER**
needs an LB-10 or LB-05/LB-06 decision first. Sizes are focused engineer-days.
They are estimates with stated confidence, not commitments.

| ADR-007 component | Work | AC | Status | Size (confidence) |
| --- | --- | --- | --- | --- |
| §1 identifiers, §3 catalogue | Generator over Nest controllers (AST), Edge entrypoints, Vercel crons, queue processors and startup effects; committed generated catalogue; freshness and totality gate; cross-check against OpenAPI operation IDs; retired-ID ledger so an ID is never reused | AC-001 | NOW | 2–3 (high) |
| §1 identifiers, LB-11 | Typed identifier taxonomy, SECURITY_SPEC §4 error envelope schema, error-code registry, per-operation effect and identifier declarations keyed by the catalogue; admission refuses an enabled operation without them | AC-001, AC-010 | NOW (skeleton); per-operation content is OWNER (LB-06, OWNER-API-001) | 1–2 (high) + 0.5–1 per 20 effectful operations (medium) |
| §2 boot policy, TCB | Strict boot-policy schema and verifier: Ed25519 keys, signer roles and quorum, environment binding, closed control-plane list. Production source is `NO_TRUST_ROOT` until LB-10 | AC-002, AC-005 | NOW (verifier); provisioning is OWNER | 1–2 (high) + 2–3 provisioning and TCB mutation suite (medium) |
| §4 profile manifest, §5 admission | Strict manifest schema; signatures over exact bytes; canonical-encoding check rejects duplicate keys; admission findings (unknown field, wrong environment, artifact or catalogue digest, missing dependency, unclassified or undeclared operation, Edge or provider operation, window, sequence, quorum) | AC-003, AC-004 (inputs) | NOW (pure); immutable admission receipts NEXT | 2 (high) + 1–2 (medium) |
| §5 activation state machine | Exact transition table (pure) | AC-003 | NOW | 0.5 (high) |
| §5 durable CAS engine | Control-plane tables via migration (manifests, activations, append-only transitions and outbox, cohort assignments); SERIALIZABLE compare-and-swap with exclusion constraints; lost-response lookup by intent; terminal states never resurrected | AC-003, AC-004, AC-012 | NEXT | 4–6 (medium) |
| §6 deterministic selection | Pure selector (staged cohort exact match, else exactly one cohort-free enabled manifest, else deny) | AC-004 | NOW (pure); concurrency proofs NEXT | 1 (high) + 1–2 (medium) |
| §7 enforcement, stage one | Global guard consults the envelope: catalogue lookup, lock, boot policy, selection, enabled set and dependency closure, fence | AC-006 (HTTP) | NOW, locked | 1 (high) |
| §7 enforcement, stage two and fence | Post-authentication interceptor (tenant and school selection; recheck before handler and before first byte); queue worker gate in `JobDrainService`; cron as child operations; streaming denied until bounds are declared | AC-006, AC-007 | NEXT | 5–7 (medium) |
| §7 cross-instance proof | Two backend processes against one local Postgres: revoke between admission, read, serialization and first byte; the effect and revocation race has exactly one recorded winner | AC-007 | NEXT | 2–3 (medium) |
| §8 byte capabilities | Only for file operations the profile enables (D3-FILE owns the custody model) | AC-008 | OWNER (LB-05 decides whether files are in) | 0 if none enabled; else 3–5 (low) |
| §9 uncertainty | `INDETERMINATE` and `RECONCILE_BEFORE_RETRY` for transitions and enabled effectful operations | AC-010 | NOW (registry); per-operation NEXT | follows LB-11 |
| §10 compatibility, provenance | Web client window; ADR-004 promotion receipts; artifact manifest with `N/A` receipts for absent surfaces | AC-011 | NEXT, with LANE-MERGE and LANE-OPS | 2–3 (medium) |
| Operator tooling | Offline manifest authoring and signing CLI (hardware key), admission receipt, control-plane transition commands, disable-only emergency path | AC-012, BP-RELEASE-RECOVERY-001 | NEXT (test keys); live use is OWNER | 3–5 (medium) |
| Discovery (LB-12 server) | Authenticated, paginated projection of the selected profile's enabled operations; a UX hint, never authority | BP-RELEASE-AC-001, BP-CAPABILITY-AC-001, UX-NAV-AC-001 (server half) | NOW | 1 (high) |
| Owner gate | Immutable receipts for every LB-10 decision; activation approval | AC-012 | OWNER | owner time |

Engineering still open after this lane's NOW work: about 22–37 focused
engineer-days (NEXT rows, excluding byte capabilities), plus LB-06
classification of the enabled operations. That classification scales with the
LB-05 operation count, which is unknown today.

### 5.1 Status of the NOW rows (2026-10-07, branch `feature/release-authority`)

| Commit | What landed | Clause |
| --- | --- | --- |
| `1f53600c1` | Generator, gate `[59]` and the committed catalogue (1,819 nodes then; 1,820 with discovery). All 1,728 published handlers match OpenAPI exactly | INV-AUTHZ-031 |
| `1905c3a98` | Identifier taxonomy, error registry (3 emitted codes), empty operation-contract registry | INV-CONTRACT-029 |
| `c867d495a` | Activation lock, boot-policy and quorum verifier, manifest admission, state machine, selector, production sources, stage-one envelope wired into `ReleaseAdmissionGuard`, readiness-check rules | INV-AUTHZ-032 |
| `5cc3b6274` | `GET /api/v1/release/discovery` with the generation recheck; OpenAPI regenerated | INV-AUTHZ-033 |

Each clause has mutation proofs: the mutated rule fails its suite, and
restoring it passes. In a deployed runtime, behavior is unchanged: every
non-probe operation gets the same synchronous 503.

Known limits:

- **Legacy Dart SDK not regenerated.** The canonical generator resolves
  `analyzer` 14.5.0, which breaks `build_runner` 2.16.1. The failure is
  identical at base `e75af030d`, so `release_api.dart` and its four models must
  be generated once the toolchain is pinned.
- **Pre-existing readiness failure.** The readiness check fails at base on a
  `PRODUCT_SPEC.md` phrase. That file belongs to LANE-PROFILE.
- **Governance-protected paths.** The clauses, gates and readiness rules
  (`scripts/`, the invariants spec) need the signed maintenance route when they
  land.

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
- **Development and test.** Unrestricted runtimes keep today's behavior: the
  guard admits. The envelope's admit path is exercised only by tests with
  isolated, in-memory test identities (BP-RELEASE-MANIFEST-001). Private test
  keys are generated per test run and never committed.
- **Discovery.** In a deployed runtime without an admitted profile, the
  discovery operation is itself denied by the guard. In development it answers
  with the typed `NO_PROFILE_SELECTED`, never an empty list that could be read as
  "nothing is available."

Unlocking is a reviewed source change. It requires ADR-007 `Accepted`, the
LB-10 receipts, the NEXT rows above with passing adversarial suites, and a
readiness-check update that ties the lock to those facts. No single person or
variable can open a deployed runtime by configuration.

## 7. Critical path and dates

| Date | Must be true | Owner |
| --- | --- | --- |
| 2026-10-24 (target) | LB-05 names the profile's operations; LB-06 review starts | LANE-PROFILE, owner |
| 2026-11-01 (target) | LB-10 decisions (signers and quorum, custody, revocation SLO, emergency authority) taken, so test keys can be replaced by the real public keys | Owner |
| 2026-11-15 checkpoint | Durable CAS, stage two, fence and cross-instance suites green locally; decide on the amendment proposals if any NEXT row is still red | LANE-RELEASE, owner |
| 2026-11-28 staging | Boot policy provisioned in protected staging configuration; staging profile `STAGED` for an internal test cohort; adversarial suites re-run against staging | LANE-OPS, owner |
| 2026-12-12 cutover | Production profile admitted, `STAGED` for the first school, then `ENABLED` with the owner's activation receipt | Owner |

The date most at risk is 2026-11-28. It needs LB-10 by early November and about
22–37 engineer-days of NEXT work in roughly seven weeks. That is feasible for one
focused lane only if LB-05 keeps the operation set small, roughly 100–200 HTTP
operations. Every additional operation class (files, providers, native) adds its
AC suite.

## 8. Owner decisions this plan needs

Detailed options, costs and a recommendation are in
[`owner-decisions/LB-10-RELEASE-TRUST.md`](owner-decisions/LB-10-RELEASE-TRUST.md):
signing identities and quorum; root and online key custody (hardware token,
cloud KMS, HSM); exact staged selectors and cohort; promotion authority;
emergency disable and recovery authority; compromise policy; revocation SLO;
activation approval. Separately, LB-05 and LB-06 must name and approve the
enabled operation set, and OWNER-API-001 must settle identifier, retry and
reconciliation semantics for the money or idempotent writes the profile enables.

## 9. What would prove this plan wrong

- A deployed runtime (`NODE_ENV=production`, `VERCEL=1` or any `VERCEL_ENV`)
  answers anything other than today's 503 for a non-probe operation before the
  lock is opened by a reviewed change.
- An executable binding (controller handler, Edge entrypoint, cron, queue job or
  startup effect) exists without a catalogue entry, and the freshness gate still
  passes.
- A profile enabling an `UNCLASSIFIED`, Edge, provider or undeclared effectful
  operation is admitted.
- The pure selector returns a manifest for an ambiguous context, or a caller can
  choose the context through headers, query, token claims or payload.
- Discovery returns operations a selected profile does not enable, or claims an
  unrestricted mode in a deployed runtime.
- Measured LB-05 scope or the NEXT engineering days exceed the window by more
  than the stated ranges. In that case the 2026-11-15 checkpoint must move the
  date or take an amendment; it must never weaken a gate.
