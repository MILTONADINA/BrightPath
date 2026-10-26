# Full-scope delivery plan

Working plan recorded 2026-09-05, America/Chicago. The owner has set a two-week
target (interpreted as 2026-09-19) and directed faster execution. This is a
target, not an evidence-backed promise of completion. All 54 countries, named
institution types and Blueprint workflows remain in scope. Production-owner
actions remain outside the active code-convergence goal's authority.

## Current evidence and forecast

The full delivery percentage and completion date are **not yet estimable**.
Do not manufacture them from lines changed, tests passed or audit rounds.
This dated snapshot is planning evidence, not a replacement for machine state:

- Blueprint manifest: 767 nonterminal candidates with no populated complete
  requirement-to-recovery traces; independent semantic review absent.
- Legacy register: 173 rows (141 atomic, 32 controls), all pending; 480 unresolved
  applicability cells. These labels do not prove that implementation is absent.
- No exhaustive country/institution/workflow evidence matrix was located in the
  bounded review. Existing country seeds and UI lists are not support proof.
- Current source contains a production release guard that denies non-probe
  requests; planned operation-level authority is not implemented by that guard.
- Current loop: zero qualifying repeats and no admitted zero anchor. Formal
  sweep coverage is not the same metric as existing unit-test coverage.

Sources: `PRODUCT_REQUIREMENT_REGISTER.csv`, `PRODUCT_SPEC.md`,
`../architecture/BLUEPRINT_RECONCILIATION.json`,
`../architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`,
`../../backend/src/common/guards/release-admission.guard.ts`,
`../../scripts/masterpiece/state.json` and bounded independent reviews.

## Execution change

> **2026-10-07 note:** the priority in the next paragraph is superseded in part.
> Launch-blocker product lanes now run on `feature/*` branches in parallel with
> graph setup; see
> [Controlled first-school release](#controlled-first-school-release-and-launch-blocker-census--2026-10-07)
> below. The original text is kept as the record of the earlier direction.

Owner priority: the graph must drive every workstream; complete its end-to-end
setup before resuming unrelated product edits. The primary entry point is now
`scripts/masterpiece/engineering_graph.py next`, using the retained private
evidence directory. It selects check execution, observation, repair or eligible
review work. `GRAPH-SETUP` preserves this priority. Canonical Blueprint review
and current convergence adapters are connected read-only; current evidence is
not admitted because reconciliation is incomplete and the legacy ledger still
needs its governed recovery. Durable review ownership/checkpoints now preserve
selected work across sessions. Product implementation dispatch/completion,
concrete requirement-to-task/evidence mapping and full path integration remain open.
`engineering-graph.json` now decomposes GRAPH-SETUP into GRAPH-TASKS,
GRAPH-ADMISSION, GRAPH-EXECUTION, GRAPH-COMPLETION, GRAPH-INTEGRATION and
GRAPH-TOOL-PARITY. All are required; declarations are not approval/completion.
Do not report setup complete from local checks or an advisory selection alone.

1. Run product reconciliation and bounded implementation reviews concurrently
   with the remaining concrete harness repairs. The shipping-sequence table is
   dependency order, not a requirement to leave independent product work idle.
2. Keep one integration owner for the shared dirty tree. Independent agents use
   bounded read-only lanes; any future implementation delegation needs explicit
   disjoint ownership. Preserve all existing changes.
3. Finish the recorded harness defects under their existing acceptance criteria.
   Verification recursion stops at the reviewed OS/runtime/compiler/crypto/tool
   bootstrap. New harness work requires a concrete counterexample or an actual
   uncovered requirement; speculative hardening cannot displace product delivery.
4. Run focused checks per coherent fix, then the costly complete battery once
   the relevant batch settles. Do not repeatedly run unrelated full suites.
5. Report verified end-to-end journeys, terminally resolved requirements,
   remaining critical-path blockers and forecast changes. Component test counts
   are evidence for components only, never a percentage of product completion.

## Dependency packages and exit evidence

| ID | Work | Depends on | Exit evidence |
| --- | --- | --- | --- |
| D1 | Reconcile the entire Blueprint and expand the legacy register/applicability matrix | Existing source inventory | Every candidate has reviewed disposition and full trace; all required atomic outcomes and country/institution variants accounted for; independent bounded matrix plus synthesis accepted |
| D2 | Establish country/institution/provider policy packs and precise authority dependencies | Starts alongside D1 | Versioned competent sources, applicable rules and fixtures; actual authority questions named rather than blanket approval blockers |
| D3 | Verify/repair shared identity, tenancy, school scope, APIs, exact effects, offline intent, file custody and durable events | Approved portions of D1/D2 | Real boundary, authorization, concurrency, interruption and recovery evidence across surfaces; missing implementation explicitly repaired |
| D4 | Complete all core, tertiary/TVET, finance/workforce and specialist journeys | Relevant D1–D3 contracts | Every required journey has working positive/negative/recovery paths and applicable variants; no disabled-workflow completion claims |
| D5 | Complete locale, accessibility, low-end-device/network, migration, recovery and operational acceptance | Prepare now; final proof needs D4 | Exact artifacts pass the full applicable target matrix; measured device/network and recovery evidence, signals and owners |
| H1 | Finish concrete proof-harness findings | Recorded R124 findings | Native class/origin producers, Flutter private execution, replay and interruption controls satisfy existing clauses; independent review and settled aggregate pass |
| H2 | Establish qualifying launcher/bundle authority and current-tree recovery | H1; settled source and authorized Git path | Committed launcher plus reviewed manifest; superseding inventory, discovery, reviewed declarations, fresh four-role proofs, terminal ledger and roll-forward accepted; preserve historical R122 origin |
| C1 | Establish zero anchor and two unchanged repeats | D1–D5, H2, current canonical battery | Fresh complete zero anchor, then two qualified fresh-process exact-repeat zero receipts against unchanged source/contract |
| R0 | Controlled portal-only first-school release (owner mandate decisions D3 and D6 of 2026-10-07, recorded below) | Its own approved profile; the package D2 slice for that profile (the country, institution and provider policy pack for the named school's jurisdiction); the package D3 and D4 slices of the rows it enables, including package D3's D3-SESSION and D3-FILE portal steps; the package D5 slice for that profile (its locale, WCAG 2.2 AA on every enabled screen, and measurement on the named low-end device and networks); the ADR-007 runtime envelope (LB-09) and trust decisions (LB-10); the owner decisions in the queue. Not C1, and not package D1's global Blueprint semantic matrix | Every enabled row `VERIFIED` on the exact tree; the profile's own artifact, migration, configuration, security, recovery and operational evidence; accessibility evidence and measured device and network evidence for every enabled journey (profile section 7, `CLAUDE.md` rule 7); an independently reviewed, owner-approved disposition of the enabled rows, and of the control prerequisites they depend on unless the owner adopts the narrow subset reading (OWNER-DOC-001 question 4), with no `PENDING` cell; owner activation; a healthy observation window. Never described as `CODE-CONVERGED` or general availability |
| R1 | Release readiness for general availability and every release beyond R0, plus authorized production aftercare | D5/C1 and required owners | Exact artifacts, profile/custody/configuration, migration/restore, authorized rollout and healthy observations; never inferred from local convergence |

D3–D5 must inventory existing implementation rather than assume a rewrite.
Review proposed architecture for necessity and feasibility before treating it
as accepted implementation scope. Any material simplification requires the
appropriate reviewed specification/decision; never weaken a gate to meet a date.

## Controlled first-school release and launch-blocker census — 2026-10-07

### Recorded owner direction (D3 and D6)

In this section D3, D6 and D1 name the owner-mandate decisions of 2026-10-07,
not the dependency packages in the table above.

On 2026-10-07 the owner delegated the decisions that move the launch date most
to the engineering session ("for the decisions that move the dates most, i give
you full powe and mandate to make those decisions, i need this asap"). Under
that mandate the session took decisions D3 and D6 and kept them in the owner's
private handoff record `OWNER_MANDATE_DECISIONS_2026-10-07.md`. This section is
their repository record. Like the 2026-09-05 entry in
[`SHIPPING_SCOPE_DECISION.md`](SHIPPING_SCOPE_DECISION.md), it records a
conversation decision. It is not a cryptographic approval receipt, an
independent review verdict or evidence that the product works, and the owner
may override it at any time.

- **Controlled release before C1 (D3.1).** One controlled release, portal-only,
  for one named first school (R0 above), may ship before C1 (the global zero
  anchor plus two qualifying repeats). It ships under its own release profile
  and its own evidence: journeys, security, recovery and observation. General
  availability, and every release beyond that cohort (R1), still requires C1.
- **Semantic gate for that release (D6).** Global Blueprint semantic admission
  (package D1's 27-chapter reconciliation, its capture and the span matrix required by
  `INV-VERIFY-056`) gates C1, general availability and every release beyond the
  controlled cohort. It does not gate the controlled release. That release
  instead requires an independently reviewed, owner-approved semantic
  disposition of every requirement row its profile enables, with every
  `PENDING` applicability cell in that subset settled (`PRODUCT_SPEC.md`
  `BP-DONE-AC-001`). Rows the profile does not enable stay disabled and
  unclaimed. A feature-level receipt never stands in for the global gate.
- **Surface (D3.6).** The first cohort is portal-only. Android follows after
  launch.
- **Environments (D3.3).** Live Supabase stays deferred for cost, and all proof
  runs on local Docker/PostgreSQL until a staging project at the
  launch-candidate stage (target 2026-11-28) and production cutover after
  verification (target 2026-12-12). These dates are targets, not forecasts.
- **Release trust (D3.5).** ADR-007 stays unamended and `Proposed`. The
  controlled release still needs its runtime envelope and the owner's trust
  decisions under `INV-AUTHZ-028`; the amendment question returns at the
  2026-11-15 checkpoint.
- **Foundation import (D3.2).** Historical foundation work reaches `dev`
  through reviewed `feature/*` pull requests, which the owner merges, before
  graph admission of the product tasks that depend on it.

This is a staged rollout, not a scope reduction: "controlled test cohorts and
staged technical rollout do not reduce shipping scope"
(`SHIPPING_SCOPE_DECISION.md`) still holds. The controlled release would claim
exactly this: every row its profile enables is `VERIFIED` on the exact tree;
the profile's own artifact, migration, configuration, security, recovery and
operational evidence exists; the subset disposition above is approved; the
ADR-007 runtime envelope admits the profile; the owner activates it; and the
observation window is healthy. It makes no `CODE-CONVERGED` claim about the
tree. The full-scope packages and exit evidence above are unchanged, and no
completion percentage follows from this posture.

One contract question stays open. `PRODUCT_SPEC.md` section 2 and
`BP-RELEASE-ACTIVATION-001` read `RELEASE-READY` as building on
`CODE-CONVERGED`, so the canonical ladder has no name yet for a release that
precedes convergence. The owner settles that wording through
[`owner-decisions/OWNER-DOC-001.md`](owner-decisions/OWNER-DOC-001.md). Until
then no document may describe the controlled release as `CODE-CONVERGED`,
unqualified `RELEASE-READY`, `PRODUCTION-COMPLETE` or generally available.

**Bound documents.** `PRODUCT_SPEC.md` and `SHIPPING_SCOPE_DECISION.md` are
content-bound: the Blueprint reconciliation manifest binds their exact digests,
and so do retained review evidence and other bound files, so editing either one
directly makes `blueprint_reconciliation.py --structure` and graph projection
fail. Their posture wording is therefore prepared as exact patches in
[`pending-bound-edits/`](pending-bound-edits/README.md), to land in the next
governed, batched rebind. Until those patches land, the sentences they replace
are superseded by this record.

### Launch-blocker census, lanes and decisions

**Launch-blocker census checkpoint.** A read-only census, retained in the
owner's private session record and not in this repository, found 35 blockers
(LB-01 to LB-35) beyond D3-SESSION and D3-FILE between BrightPath and the
controlled release. Its sizes are proxies (no source records hours). Its long
poles are LB-09/LB-10, the ADR-007 runtime envelope and trust decisions; LB-13,
the landing path to `dev` and `main`; LB-08, legal approval for real student
data; and LB-05/LB-06/LB-07, the profile, its subset review and school policy.
LB-09 also gates the 2026-11-28 staging candidate, not only production: the
release guard answers 503 whenever `NODE_ENV=production`, `VERCEL=1` or any
`VERCEL_ENV` is set, which includes previews
(`backend/src/common/guards/release-admission.guard.ts`,
`isReleaseRestrictedRuntime`). The 2026-11-15 ADR-007 checkpoint is therefore
the real decision point for the launch date.

**Current immediate next.** The owner preserves `db-backup-2026-09-11` before
2026-10-10 21:17 CDT (LB-01) and names the first school, its jurisdiction and
topology (LB-04). LB-02 is decided by D6. The release-authority, profile and
merge lanes run in parallel.

**How the work runs.** Under the owner's 2026-09-29 direction and mandate
decision D1 (scheduler reorder) of 2026-10-07, launch-blocker lanes work in separate clones on short-lived
`feature/*` branches, in parallel with graph setup. Work landed outside the
graph needs graph re-verification before any graph-admitted completion claim.
The R1 dependency edge in `scripts/masterpiece/engineering-graph.json` is graph
source; it changes only with the next graph-package install, which the
graph-package lanes own, and not through this document.

**Profile and owner decisions.** The draft profile is
[`release-profiles/FIRST_SCHOOL_PORTAL_V1.md`](release-profiles/FIRST_SCHOOL_PORTAL_V1.md)
and its independent-review brief is
[`release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW.md`](release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW.md).
Owner-only choices are queued, most-unblocking first, in
[`owner-decisions/OWNER_DECISION_QUEUE.md`](owner-decisions/OWNER_DECISION_QUEUE.md).
None of these files approves anything.

## Immediate checkpoint and two-week risk control

Before assigning an overall percentage or calendar forecast, build the finite
remaining-work census: each atomic deliverable is mapped to existing code,
implementation gap, missing verification or external dependency. Record its
dependency, exact closing check, effort range, evidence for that estimate and
confidence. Start with the shared blockers that affect the most journeys;
propagate discoveries across the full register rather than sampling a small
release and calling it complete.

The next planning checkpoint must answer whether the full target fits the
remaining 14-day window and identify the capacity/authority dependencies. An
unestimated package remains an explicit schedule risk, not zero effort. The
current full-scope deadline is high risk and is not yet a supported commitment.
Do not wait until the deadline to surface an infeasible path or silently reduce
scope. Update the forecast as verified vertical work supplies actual velocity.

Known run measurements are not delivery estimates: the historical full protocol
suite took 48m49.782s before later findings; the installed Flutter input-copy
diagnostic took 7m30.062s. Neither measures remaining engineering, the whole
canonical battery, independent review, country-policy evidence or release work.

The YAML reader's bounded parser/result-validation component now has 43 focused
methods passing, including real isolated Dart execution. Production asset-schema
consumer and full Flutter launch integration remain H1 work; this is not runtime
qualification. Evidence: `../audit/R124_DART_YAML_READER_20260905.md`. Do not let
the remaining integration grow into an unrelated compiler-verification project.

## First independently mapped product blockers

Read-only reviews on 2026-09-05 establish concrete implementation gaps, not just
missing receipts. Neither review ran tests, checked deployment or approved a
broader product surface. These are bounded work packages within D3, not a smaller
release definition. Keep all downstream auth and file categories in the census.

### D3-SESSION — implement one complete BFF session journey first

Accepted basis: ADR-005; `AUTH-WEB-AC-001` through `010`; product
`BP-SESSION-CREATE/REFRESH/REVOKE-001` and their acceptance criteria.

Observed: `apps/portal/src/contexts/auth-helpers.ts` signs in directly through
Supabase; `AuthContext.tsx` retains and refreshes provider sessions;
`lib/auth/supabase-client.ts` enables persistence and auto-refresh via
`durable-auth-storage.ts`/localStorage. Shared transport injects Bearer.
`backend/src/auth/auth-session.controller.ts`'s login route is an authenticated
audit hook, not a credential-exchange endpoint. Portal Vercel routing has only
the SPA fallback. Existing tests assert this transitional behavior.

Closing slice: email/password login → safe principal read → refresh → logout,
with durable keyed opaque-handle hashes, encrypted server-held provider
credentials, expiry/revocation and refresh CAS; cookie authentication and
server-bound Origin/Fetch-Metadata/CSRF enforcement; native Bearer preserved,
mixed credentials rejected; API-before-SPA routing and cookie-safe transport.
Use isolated keys/accounts/database, not production custody.

Required proof: one browser and two backend instances sharing a real test DB;
provider-token canaries absent from browser responses/state/storage/caches;
correct cookie/no-cache behavior; one permitted concurrent refresh chain;
logout/refresh cannot resurrect a revoked session; replay and CSRF failures
occur before effects; API cookies survive routing and SPA navigation remains.
Mutation-prove the enforced boundaries. This is not OAuth/signup/MFA completion.

### D3-FILE — enforce lifecycle and resource authorization end to end

Accepted basis: API-FILE-001 and its acceptance criteria; Blueprint candidates
0398/0638 remain nonterminal and do not alone approve LMS activation.

Observed implemented chain: Flutter chat-image reserve → raw PUT → confirm →
signed read; matching storage URLs resolve to tenant/sender/category-bound
file IDs, and participant-authorized reload refreshes links. Preserve those
identity and lost-response controls. Do not report the entire chain absent.

Concrete gaps:

- `file-confirmation.helper.ts` creates a normal record; Prisma `file_records`
  has no scan/ingest state. Generic read and chat attachment lack a USABLE gate.
- `files.service.ts` exempts staff from object ownership; a test explicitly
  accepts another uploader's file. Generic GET can bypass conversation-level
  membership. Require the relevant resource/school relationship, not role rank.
- `messages-attachment.helper.ts` accepts nonmatching URLs without file lookup;
  assignment multipart upload directly inserts submission-file references and
  uses a public-URL helper. Keep external hyperlinks distinct from uploaded
  evidence and migrate applicable attachment flows to canonical file identity.
- Reservation exposes a provider path, and Flutter durably checkpoints path
  and capability URL. Durable state must use opaque reservation/file IDs and
  acknowledged progress; capabilities remain transient.

Required proof: real storage/test-DB round trip; confirmation is idempotently
QUARANTINED and neither readable nor attachable; only inspection of the exact
immutable object can produce USABLE; wrong-object, malicious, timed-out and
substituted content never promotes. Attachment is separate/idempotent and checks
current caller/tenant/resource authority. Test authorized refresh, denial,
lost responses at each boundary and durable abandoned/rejected cleanup.
Do not imply previously issued capabilities can be recalled or mandate a
universal proxy. Provider availability and production migrations remain unproved.

These two packages take priority over new speculative audit features. They
still need effort sizing after the relevant contracts and schemas are read;
their existence invalidates a forecast based solely on running two more sweeps.

### D3-SESSION execution checkpoint — 2026-09-05

Added the dormant backend custody helper and its implementation contract.
Thirty-eight focused tests pass; independent source review found no blocking
defect; a real source mutation removing generation binding caused the intended
failure, then restoration passed. Full backend TypeScript checking and targeted
lint pass. See `../audit/R124_BFF_CUSTODY_20260905.md` for bounded evidence.
This is a component, not a completed login journey or an ADR closure. No routes,
portal behavior, native authentication, production keys or managed DB changed.

**Next at that checkpoint (superseded by the checkpoint below):** separate durable BFF session table/store and
real isolated PostgreSQL tests using two independent clients. Do not reuse the
advisory `user_sessions` table. Implement one-owner refresh claim, terminal
revocation/reauth fencing and conditional finalization without a DB transaction
across provider I/O. Handle logout-all versus creation with a durable principal
generation; a session-row CAS alone cannot solve that race. Pretenant identity
records never grant business authority. Then join backend endpoints and browser
transport/routing under the accepted ADR, retaining native Bearer behavior.

Docker responded successfully during this checkpoint. No PostgreSQL migration
or transition test has run yet. Do not rerun unrelated completed YAML/inventory
diagnostics while implementing this product slice. No qualifying sweeps have
been added and no overall completion percentage is inferred.

### D3-SESSION durable storage checkpoint — 2026-09-06 UTC

Added the pending, additive PostgreSQL migration and matching Prisma models:
identity epoch, one-use login attempt, session, logout-only handle history and
typed transition events. Eight private routines implement admission/read,
single-owner refresh/finalization/failure, single-session revoke and global BFF
revoke. No browser routes or provider calls are activated.

Evidence: `../audit/R124_BFF_SESSION_STORE_20260906.md`. Twenty-four actual
PostgreSQL cases plus one no-network admission case pass; controlled barriers
prove both commit orders for creation/logout-all and refresh/revoke-one/all.
The existing owned PostgreSQL gate passes all eight component floors, including
finance, school scope, import and passkey checks. Its generic Jest path checks
admission only; the mandatory database floor prevents mistaking that for real
database conformance. Source mutation proves epoch and generation enforcement.
Prisma validation/generation, backend typecheck and targeted lint pass.

**Next at that checkpoint (superseded below):** connect a typed NestJS BFF store adapter to
these routines and credential custody; enforce live-principal revalidation,
bounded policy configuration and fail-closed missing-schema/storage behavior.
Then implement the password-login/principal/refresh/logout endpoints with
same-origin cookie/CSRF controls and provider exchange, followed by the portal
transport/routing migration. The SQL row is private storage, not an accepted
principal; corrupt envelope or changed live authority must deny in the adapter.
An old handle is usable solely for its own CSRF-protected logout, never normal
authentication. Do not retry a possibly consumed provider refresh token.

Full target migration replay, real provider/browser/Vercel topology, native
regression, cleanup/retention/custody approvals and the complete canonical
battery remain open. No production database, config, login behavior or native
session path changed. The dedicated disposable database container was removed;
logs remain. No qualifying sweep or release completion is claimed.

### D3-SESSION adapter checkpoint — 2026-09-06 UTC

The typed store/custody adapter and base identity authenticator are implemented
but not mounted. The adapter parameterizes private routines, validates exact
acknowledgements and returned binding, decrypts material, maps missing-schema
failures and redacts other storage errors. The authenticator uses the existing
canonical account/tenant/provider-session validator after cryptographic token
verification, binds live user/tenant identity and checks durable state again
after asynchronous account validation. Native Passport retains its prior
verification settings through the shared, frozen configuration helper.

Evidence: `../audit/R124_BFF_ADAPTER_20260906.md`. Four unit suites pass 127
tests; the real PostgreSQL suite passes 29 cases (28 DB + admission), including
four actual Prisma adapter cases. The combined owned database gate, backend
typecheck and targeted lint pass. Removing the final durable check causes seven
intended failures; restoring it passes. No live/provider/browser claims follow.

**Next at that checkpoint (superseded below):** implement and test the BFF HTTP session contract:
reviewed cookie/Origin/Fetch-Metadata/CSRF policy, isolated provider password and
refresh exchange, bounded configuration, safe principal DTO and login/current/
refresh/logout endpoints. Integrate credential intake before global subscription,
password-change and MFA checks, and make the existing controller auth guard
consume only a trusted BFF principal while preserving sync identity checks and
native Bearer behavior. The present global guards fall back to Bearer parsing;
adding a controller alone is insufficient. Reject cookie-plus-Bearer ambiguity.

Keep provider I/O outside DB transactions and never retry an ambiguous refresh.
Only after those boundaries pass should portal routing/transport/auth state
switch. Context/impersonation, onboarding, OAuth, recovery, MFA and offline
ceremonies remain explicitly open; the base authenticator is not their adapter.
Full target build, provider/browser/native integration and canonical convergence
remain open. Test containers were removed and logs retained; production is
unchanged.

### D3-SESSION HTTP request boundary checkpoint — 2026-09-06

The ordinary cookie-request policy and upstream intake guard are implemented,
with a private exact-request/principal bridge into `SupabaseGuard`. Real
Nest/Express/Passport HTTP tests compose intake before existing subscription,
forced-password and MFA guards. They prove valid cookie requests, live policy
denials, sync replay identity checks, native Bearer preservation and rejection
of CSRF/origin/metadata/credential-confusion failures before store lookup.
Account/store databases in this HTTP fixture are doubles; it is not a real
provider/database/browser journey or proof of AppModule activation.

Evidence: `../audit/R124_BFF_HTTP_BOUNDARY_20260906.md`. Seven focused suites
pass 239 tests, including 17 composed HTTP cases. Disabling CSRF equality causes
four failures; substituting arbitrary `request.user` for the private bridge
causes the upstream-spoof HTTP test to fail. Both mutations are restored.
Independent source review found no concrete bypass in this bounded boundary.

**Current immediate next:** implement isolated provider password/refresh
exchange, server-owned bounded runtime configuration and preauthentication
binding, then safe principal DTO plus login/current/refresh/logout endpoints.
Refresh and logout must use their explicit transition paths: ordinary intake
cannot require an unexpired provider access token to refresh it, or require an
ACTIVE current handle to use the logout-only locator. Their Origin/metadata/CSRF
checks must remain mandatory; never add a broad public-route cookie exemption.
Resolve login identity before capturing its durable attempt epoch, perform
provider I/O outside transactions, match the verified result to that attempt,
and never replay ambiguous refresh material.

Mount the reviewed intake in the actual application before global policy guards
only with the endpoint/configuration/routing contract proved. SameSite=Lax and
exact configured HTTPS-origin helpers are not production proxy/cookie evidence.
Then integrate and prove the same-origin portal transport and removal of browser
provider credentials. All additional ceremonies and original full-scope delivery
remain open. No production action, qualifying sweep or completion claim follows
from this checkpoint.

### D3-SESSION endpoint and runtime checkpoint — 2026-09-29

Owner directive (2026-09-29): resume product work, launch blockers first.
Work happened in an isolated clone on `feature/d3-session-bff` from
`e75af030d`; the live repository and production were not touched.

Correction to the record: the provider password/refresh exchange and the
private login/refresh/logout orchestration already existed at the base commit
(the `fa097efd1` snapshot) with passing specs, although no checkpoint above
recorded them. They were reused, not rewritten.

Added the remaining slice: server-owned bounded runtime configuration (no
lifetime/origin/key defaults; unset flag → disabled runtime answering 503;
enabled but invalid → refuses to start), the ceremony request policy (exact
Origin, Fetch Metadata, no `Authorization` header, JSON when typed), the
`@BffTransition()` route marker that makes ordinary cookie intake skip only
the five transition routes (never `@Public()` routes), the allowlisted browser
DTO, and `POST auth/web-session/login`, `GET …/current`, `GET …/csrf`,
`POST …/refresh`, `POST …/logout` with per-route rate limits, registered in
`AuthModule` behind the disabled-by-default runtime. Refresh does not require
an unexpired provider access token; logout uses the revocation-only locator
and still requires CSRF; a denied refresh keeps the cookie so a losing
concurrent refresh cannot evict the winner's cookie. The CSRF probe is a
design addition so a reloaded tab can refresh after access expiry. Routes
avoid `auth/session/login`, which is the existing authenticated audit hook.
Clause INV-SEC-034 was written for this shape and is mechanically enforced.

Evidence: `../audit/R124_BFF_ENDPOINTS_20260929.md`. Fourteen focused suites
pass 411 tests, including 20 endpoint HTTP cases over the real controller,
intake and global policy guards, validation pipe, JWT verification and
provider exchange with in-memory storage doubles. Four source mutations
(transition skip, ceremony Bearer denial, logout CSRF, projection leak) each
fail their adversarial tests; restored runs pass three times. Backend
typecheck, zero-warning lint, OpenAPI freshness, DTO-binding, god-file,
semgrep, vacuous-test and spec-traceability gates pass locally.
Canonical Docker battery: run 1 on `a9ea061a1` passed every test but
missed the statements floor by 0.02% (untested runtime assembly); run 2 on
`750d586cf` passes with 1730 suites / 25,199 tests and coverage
99.31/99.00/99.24/85.00 against floors 99/99/99/81, receipt CURRENT. `openapi.json`
carries the five operations; the mobile SDK projection is unchanged and the
legacy SDK was regenerated and formatted with CI's Dart 3.12 because local
Dart 3.13 no longer emits the tracked style, so CI gate [27] is the authority
for that regeneration.

**Current immediate next:** run the new endpoints against the real isolated
PostgreSQL store (extend the owned gate [17] runner) and prove the two
refresh/revoke race commit orders through HTTP; then mount `BffRequestIntakeGuard`
globally before the subscription/password/MFA guards with a real AppModule
ordering test, add a cookie-principal throttle tracker, and prove the Vercel
API-before-SPA routing and cookie transport. Only then switch the portal
transport/auth state to `/api/v1/auth/web-session/*`, remove browser provider
credentials, and run the browser canary tests (AUTH-WEB-AC-001). Detection
signals (AUTH-WEB-AC-009), OAuth, recovery, MFA elevation, impersonation,
onboarding and offline ceremonies remain open. No production configuration,
key, lifetime, qualifying sweep or completion claim follows from this
checkpoint.

### D3-SESSION activation and portal transport checkpoint — 2026-10-07

Isolated lane clone `lane-d3-session-bff` on `feature/d3-session-bff` from
`08ef4d273`; the live repository, managed Supabase, Vercel and production
were not touched. The 2026-09-29 "Current immediate next" was delivered in
order, everything disabled by default.

1. **Real PostgreSQL over HTTP** (`fd5775394`):
   `bff-web-session.postgres.integration.spec.ts` drives the five transition
   routes through two independent Nest instances over one PostgreSQL 17
   database copied per run from a template that gate `[17]`'s runner replays
   (hermetic bootstrap, baseline, applied ledger, platform service-role
   grants, BFF migration). Both refresh/revoke commit orders are proven over
   HTTP: revoke-first (logout commits while refresh is held between claim and
   provider response; late finalization 401, row stays REVOKED/generation 0)
   and finalize-first, sequential and concurrent (principal-row lock barrier,
   FIFO asserted with `pg_blocking_pids`; finalization commits generation 1,
   then logout revokes it through the historical handle). Floor 14; SQL and
   lifecycle mutants each fail their case.
2. **Global intake** (`7fca67184`, NEW-CLAUSE INV-SEC-027):
   `BffGlobalIntakeGuard` is registered in AppModule after release admission
   and before the throttler and the subscription, forced-password and MFA
   guards; inert while the runtime is disabled. The ordering test
   instantiates AppModule's own `APP_GUARD` providers and asserts outcomes
   only that order produces; the OpenAPI export is the real DI boot proof.
3. **Cookie-principal tracker** (same commit): the throttler keys on the
   intake-validated principal (private bridge only), else the verified Bearer
   subject, else the address; one principal has one budget across portal and
   native credentials, proven across two instances on the shared
   `rate_limit` table.
4. **`backend/.env.example`** (`d6cd47568`): all eleven names, placeholders
   only, `BFF_WEB_SESSION_ENABLED=false`, drift test.
5. **Portal transport** (`b1c433c37`, NEW-CLAUSE INV-SEC-028): the existing
   disabled-by-default runtime flag is the backend's `BFF_WEB_SESSION_ENABLED`;
   the portal had no BFF code, so it gained a build-time selector
   (`VITE_ENABLE_BFF_WEB_SESSION`, exactly `true`) with no runtime fallback.
   In that mode: shared same-origin cookie transport (no `Authorization`,
   in-memory CSRF on unsafe methods, single-flight refresh), in-memory
   session store, browser Supabase client that refuses every
   session-acquiring call locally (no persistence, refresh or URL adoption;
   `getUser()` answers from the confirmed principal), principal-bound roles,
   confirmed-only sign-out, signup and impersonation refused. Root and portal
   `vercel.json` now rewrite `/api` to the backend before the SPA fallback;
   inert for legacy builds, but a production routing change the owner should
   review before any merge.

Evidence: `../audit/R124_BFF_ACTIVATION_20261007.md` and
`../audit/R124_BFF_PORTAL_TRANSPORT_20261007.md`. Backend: auth/common/cache
unit suites 128 files / 1941 tests; B1 typecheck, B2 zero-warning lint, B6
build, B7 Prisma, B8 OpenAPI freshness (`openapi.json` unchanged); gates
[1] [2] [3] [8] [11] [16] [26] [34] [34b] [36] [41] and the CSP gate pass.
Gate `[17]`'s owned PostgreSQL runner passes every section on its fifth run
(BFF store 32/32, HTTP proof 14/14, finance-writer 21/21). Portal: 30
web-session tests and 4 routing tests are AUTH-WEB-AC-001 **unit canaries**
(jsdom, fake transition backend; never browser evidence); the full suite in
gate `[21]`'s environment passes 2,399 files / 22,841 tests across three
shards. Mutations: 11 backend boundaries, 3 SQL commit-order mutants and 17
portal boundaries each fail and restore byte-identical. The canonical backend
battery runs once on the final HEAD after this documentation commit and is
reported in the handoff with its `check` line.

Pre-existing defects found and attributed (not introduced by this lane):
the BFF store suite expected a raw provider message that `passwordLogin`
has hidden since the `fa097efd1` snapshot (INV-SEC-020); reproduced on
base-identical code and corrected without losing its identity pin. Gate
`[17]` runs 2-4 failed before any BFF section in the untouched finance-writer
call-graph suite (Prisma 10 s interactive-transaction timeouts at host load
13-88 from parallel sessions); it passed in runs 1 and 5 and its budget was not
changed. Gate `[17]`'s wrapper still fails one portable case,
`r122_postgrest_privilege_boundaries` (five post-boundary browser grants in
the existing migration corpus), reproduced identically on a worktree of
`08ef4d273`. The portal typecheck ratchet fails only on
`reporter.ts` `Sentry.setLevel`, also reproduced on that base worktree (the
owner's Sentry repair item); this lane adds no diagnostic. The portal vacuous
ratchet carries pre-existing slack (1469 against a 1491 baseline, identical on
base), deliberately left untouched. Intermittent wrong-status failures of the
supertest HTTP specs under parallel load were traced to a macOS loopback
port collision (another worker may bind `127.0.0.1` on the port of an
ephemeral `::` listener); this lane's three BFF HTTP specs now listen on
`127.0.0.1` explicitly, and other repository supertest specs keep that latent
local-only hazard (Linux refuses the second bind).

**Current immediate next:** (1) re-run gate `[17]` end to end on a quiet host
and repair or record the `r122_postgrest_privilege_boundaries` grant
regression in its own slice; (2) a real-browser AUTH-WEB-AC-001 canary:
local Nest plus Docker PostgreSQL behind an HTTPS portal origin (Vite proxy)
with an HTTPS provider double, asserting no token-shaped value in storage,
state, caches or telemetry across login, refresh, reload, cross-tab, offline
and logout; (3) an owner-authorized Vercel preview proving API-before-SPA
routing and Set-Cookie preservation through the rewrite, plus owner review of
the root `vercel.json` change; (4) size the five transition routes' IP
budgets (still shared behind one school NAT) against measured cohort NAT
populations; (5) AUTH-WEB-AC-009 detection and containment signals; (6) the
Realtime/SSE stream consuming the cookie principal; then the open ceremonies
(OAuth, recovery, invitation, MFA elevation, impersonation, onboarding,
offline replay). The independent verification-gatekeeper review was not
available in this session, so no clause, finding or ADR criterion is CLOSED.
No production configuration, key, lifetime, qualifying sweep or completion
claim follows from this checkpoint.

### D3-SESSION review-fix checkpoint — 2026-10-07

Isolated lane clone `lane-d3-session-bff` on `feature/d3-session-bff` from
`c52a887a8`; the live repository, managed Supabase, Vercel and production were
not touched, and every PostgreSQL proof used disposable local PostgreSQL 17
with isolated test data. An independent reviewer found four major and five
minor defects in the activation and portal-transport commits above. All nine
are fixed or recorded, with tests and mutation proofs; details, the
finding-to-clause map and exact source digests are in
`../audit/R124_BFF_REVIEW_FIXES_20261007.md`. Every finding matched an existing
clause; INV-SEC-034, INV-SEC-027 and INV-SEC-028 were amended in the same
commits as their fixes.

1. **The shipped sign-in screen** (`c7ea4f899`, INV-SEC-028): `/auth` signs
   in through `loginWithUsernameOrEmail`, which still called the browser
   provider client, so in web-session mode every valid credential showed
   "Invalid email or password". Only `AuthContext.signIn`, which only tests
   call, had been wired. It now runs the same BFF exchange. A test drives the
   real `pages/Auth.tsx` inside the real AuthProvider. The previous Limits
   sentence, the `b1c433c37` message and the transport evidence doc's
   "sign-in goes through `password-login.ts`" were false for the shipped UI
   and are corrected.
2. **Production verification gate** (`8f6100e67`, INV-SEC-034/028): the
   projection gains a required, nullable `emailConfirmedAt`, read from the
   provider's own `auth.users` row at login, refresh and the principal read.
   `webSessionUser` maps it, so production builds no longer stop every
   signed-in user at the gate. OpenAPI and the legacy Dart SDK were
   regenerated through the canonical scripts.
3. **Final outcomes only** (`a8100cb26`, then `d8bd8dc62`, INV-SEC-028): the
   store no longer publishes signed-out before re-reading. That transient used
   to flush the shared offline queue, read stores and query cache and drop the
   user on a lost cross-tab rotation, and flash signed-out on reload after
   expiry. Self-review found the first fix incomplete: the real server answers
   401 for a session's whole REFRESHING window (`bff_read_session` serves
   ACTIVE rows only), so a single re-read during another tab's provider call
   still signed out. The store now re-reads on a bounded backoff (about 7.75 s)
   before a 401 is final, proven against a fake backend that now models the
   claim. Transition fetch init (`same-origin`, `no-store`,
   `redirect: 'error'`) and 403 handling are pinned.
4. **Intake without writes** (`4c07e5b2c`, INV-SEC-027): cookie intake and
   the principal read validate without recording a device session; login and
   refresh record it once each. A refused cookie request now costs reads only
   (up to five indexed reads), measured over HTTP in AppModule's guard chain
   and on real PostgreSQL across two instances. Gate `[17]`'s BFF HTTP floor
   rose from 14 to 15. The disabled-runtime case now actually meters cookie-only
   requests by address.
5. **Exhaustive guard** (`6d2eb7fb8`, INV-SEC-028): the guard test now uses an
   independent list and classifies every public method and namespace of the
   installed supabase-js 2.111.0 client. That found real gaps:
   `signInWithPasskey`, `signInWithEthereum`, `signInWithSolana`,
   `registerPasskey`, the `linkIdentity*` variants, the `passkey` namespace,
   nested namespace members and the private `_`-prefixed machinery. All are now
   refused (no portal code called them).

Minor findings: INV-SEC-027 Limits now state that the `/api` rewrite may
collapse every address-keyed budget onto the portal proxy's address. The owner
preview checklist (non-production target, Sentry repair first, client address
and a single `Cookie` header) is in the evidence doc. The previous handoff's
battery digest `1a3801c3…` matched no retained artifact and is withdrawn; that
run's receipt records `logSha256` `037f6eb5…`, which `backend.log` reproduces.

Evidence: 32 mutants (23 portal, 7 backend unit/HTTP, 2 on real PostgreSQL)
each fail, restore byte-identical by SHA-256 and pass again. That includes the
five the reviewer reported surviving. Backend: focused BFF suites; auth,
common and cache unit suites 127 files / 1937 tests; `tsc` (build and full)
exit 0; zero-warning `lint:ci`; `prisma validate`; OpenAPI freshness
(out-of-tree `nest build`); `regenerate_contract_apis.sh --check` and
`mobile-dart-sdk.sh --check`. PostgreSQL 17 (gate `[17]`'s template replay in a
session-owned container): BFF HTTP 15/15, BFF store 32/32.
Gate `[17]`'s canonical runner, run twice on this HEAD at a host load of
about 21-23 from parallel sessions, stopped both times at the untouched
finance-writer call-graph suite: the same two installment settle and replay
cases failed because Prisma interactive transactions expired after 10 s. One
run on a worktree of `c52a887a8` fails identically, same two cases. A scratch
copy of the runner that records that section and continues ran every later
section: BFF store 32/32, BFF HTTP 15/15 (the new floor), and the lock,
school-scope, bulk-import, import-recovery, passkey and production-helper
proofs all PASS. That copy's trailing finance-writer "PASS" line is a stub of
its unconditional echo, not a pass. Log SHA-256: variant `f9f49c6d…`, HEAD
retry `3f227fbb…`, base `6dc9d8aa…`.
Portal: the full suite in gate `[21]`'s exact
environment passes 2,400 files / 22,856 tests across three shards on the final
code (floor 22,591). That is one file and 15 tests more than the previous
checkpoint, exactly this round's additions; shard logs `fae3d2b8…`, `a4d37c34…`,
`4dbc8c2d…`. The web-session suites plus the legacy sign-in suites (Auth,
Auth-extended, usernameAuth, UsernameLoginForm, reauth, useUsernameAuth,
Profile, route a11y) pass 19 files / 180 tests, and ESLint reports zero
warnings on every touched file. The portal typecheck ratchet
is unchanged at 2825 diagnostics, and its only new identity is the
pre-existing `reporter.ts` `Sentry.setLevel`. Light gates pass: [1] [2] [3]
[8] [11] [33] [34] [34b] [36] [41] [42] [44] [46] [52] [54] [56], plus the
direct-DB, query-drift, cross-surface and resolved-error scans. Gate [43]
fails identically on `c52a887a8` and this HEAD: the BFF RPCs come from the
still-pending migration `20260906020000`, which stays unapplied until the
owner's staging stage. The canonical backend battery passed at `daa2d0356`
(1733/1733 suites, 25,231 tests; receipt `logSha256` `3a50f80d…`). Because the
receipt binds the exact HEAD, it runs once more on the final HEAD after this
documentation commit and is reported in the handoff with its `check` line and
that receipt's `logSha256`.

**Current immediate next:** (1) the owner's Sentry repair of `reporter.ts`
(through Graph Engineering), which unblocks the portal typecheck ratchet and
every Vercel build; (2) before any address-keyed budget is relied on, measure
client-address and `Cookie`-header forwarding through the `/api` rewrite
against a non-production target. The cheapest way is an owner-deployed
header-echo function on a non-production Vercel project; the full
Set-Cookie/API-before-SPA preview waits for the staging backend at the
launch-candidate stage. If the address collapses, change the rewrite or the
trust-proxy model first; (3) a pre-intake meter (NAT-sized address budget or
session-keyed) so refused cookie traffic costs no reads, sized together with
the transition-route budgets against measured cohort NAT populations;
(4) a real-browser AUTH-WEB-AC-001 canary (local Nest and Docker PostgreSQL
behind an HTTPS portal origin with a provider double) covering login from
`/auth`, refresh, reload, cross-tab, offline and logout; (5) on a quiet host,
re-run gate `[17]` end to end, both its wrapper (not re-run this round) and
the owned runner (this round's canonical runs stopped at the load-dependent
finance-writer timeouts reproduced on base), and repair or record the
wrapper's `r122_postgrest_privilege_boundaries` grant regression; (6) AUTH-WEB-AC-009 detection and
containment signals and the Realtime/SSE stream consuming the cookie
principal; then the open ceremonies, now listed explicitly in INV-SEC-028
Limits (password recovery, settings password change and reauthentication,
verification resend, OAuth, invitation, MFA, impersonation, onboarding,
offline replay). The independent verification-gatekeeper review was not
available in this session, so no clause, finding or ADR criterion is CLOSED.

### D3-FILE checkpoint — 2026-09-29

Branch `feature/d3-file-lifecycle` (from `origin/feature/graph-agent-launch`,
base `e75af030d`). State: **`FIXED-NOT-LIVE`**. Nine commits close the listed
D3-FILE gaps in repository code with unit, mutation and real-database proof;
nothing here is deployed, and migration
`supabase/migrations/20261018060000_file_ingest_lifecycle.sql` MUST be applied
before this backend deploys — until then every `file_records` path answers a
503 naming `PENDING_MIGRATION.FILE_INGEST_LIFECYCLE` (INV-CONTRACT-008), not a
500. The migration is expand-only (INV-CONTRACT-026). Commits:
`08ca65f3f` (read/attach authorization), `0a8faee78` (quarantine lifecycle),
`152e80777` (real-PostgreSQL proof + runner floor), `9467c792d` (reservation id
issued/accepted), `40e7b1708` (Flutter pure-move split), `ae2863f98` (Flutter
opaque checkpoint, transient capability), `8b017ceac` (portal reservation id),
`af9e2f990` (provider path removed from the reservation; INV-STORAGE-005),
`38406aa89` (inspection sweep scheduled).

**Closed, with the clause each change satisfies.** `GET /files/:id` no longer
short-circuits staff by hierarchy level; a read needs a current relationship
from a closed catalogue — uploader, active participant of the conversation
whose message references that file id, the student or a linked guardian, or a
staff role row whose school scope covers the student's school — and the caller
argument is required (INV-AUTHZ-029; `file-read-authz.helper.ts`; the spec
that accepted another uploader's file for a teacher now asserts denial). A
message attachment must reference a confirmed, USABLE, sender-owned,
tenant-owned `chat_attachment` file by the new opaque `attachmentFileId` or by
the exact signed-storage URL shape the read path minted; any other URL is
refused before a row is written and legacy stored links are echoed as stored
only (INV-AUTHZ-030). Confirmation records the listed object's `eTag` and byte
count and lands the row `quarantined`; a listing without an `eTag` fails
closed; replay returns the one existing typed row. A separately executed
inspection claims `quarantined`/abandoned `scan_pending` rows atomically,
re-lists and compares `eTag` + size, reads a bounded 4 KiB prefix through a
server-minted capability with an 8 s timeout, and settles `usable` or
`rejected` (bytes removed under an observed outcome) or releases to
`quarantined` with the attempt counted; five attempts hold the row for review;
every settle write is predicated on the attempt's own claim and a lost claim
reports the row's real state. `signedUrl` is minted only for `usable` rows,
after the relationship check; chat attach requires `usable`; the reaper also
removes `rejected` rows past retention (INV-STORAGE-004). The sweep runs at
`GET /api/v1/internal/cron/file-scan` every 15 minutes and on one bounded
attempt per authorized read. `POST /files/upload-url` returns only
`{reservationId, uploadUrl, expiresIn}`; `POST /files/confirm` takes exactly
one of `reservationId` (resolved to the server-chosen path bound to tenant,
caller and category) or the transitional `path`; Flutter persists only
`uploadReservationId`, the acknowledged-PUT flag and the confirmed file id,
holds the capability in a memory-only per-isolate map, and after a restart
probes the reservation through confirm and reserves afresh on
`FILE.NOT_FOUND`; the portal confirms by reservation id (INV-STORAGE-005).
The `sig-v1` policy is byte-signature and script-bearing inspection under a
named policy version; it is not the malware/content-policy decision reserved
to `OWNER-FILE-001`, and `BP-FILE-001` is not activated.

Evidence (commands run in this clone; local Node 26, Flutter 3.47.4 against the
pinned 3.44.2). `cd backend && npx jest src/files src/messages` → 474 passed
(243 in `src/files` after the cron commit). Mutation proofs, each restored to
green: staff bypass + URL passthrough reintroduced → 13 failed; confirm lands
`usable` / attach without the `usable` predicate / substitution promotes /
mint regardless of state → 10 failed; reservation lookup unbound from
tenant/caller → 3 failed (unit + integration); provider path reinstated on the
reservation response → 7 failed; sweep schedule removed → 1 failed. Flutter:
`flutter test test/core/services test/core/offline` → 435 passed (base 427);
persisting `uploadUrl` again → 6 failed; skipping the confirm probe on an
unacknowledged row → 4 failed including the lost-PUT cases. Portal:
`vitest run` over the storage/service/course-material tests → 32 passed.
Real database: `postgres:17-alpine`, the migration applied verbatim on the
applied `file_records`/`file_upload_intents` DDL,
`file-ingest-lifecycle.postgres.integration.spec.ts` → 12/12 (CHECK vocabulary,
backfill, idempotent confirm consuming the intent once, cross-caller/tenant
refusal, one concurrent claimant, stale reclaim, exact-object promotion,
substituted/script-bearing rejection with bytes removed, outage → quarantined
to the cap, lost claim cannot settle, attach requires `usable` + sender +
tenant, reaper); storage is stubbed at the client boundary — no provider round
trip was possible here. `npx tsc --noEmit` → 0; eslint clean;
`check-openapi-freshness` PASS; `check-spec-traceability` PASS (242 clauses);
`check-dto-column-bounds` PASS; migration credential scan PASS; god-files
subgate PASS; semgrep ratchet 0/0. Canonical backend battery:
`CANONICAL_BACKEND_VERIFICATION PASS head=08ca65f3f…` (25,124 tests) and
`… PASS head=0a8faee78…` (25,193 tests, 99.31/99/99.23/85.01), both
`CANONICAL_BACKEND_RECEIPT CURRENT`; the receipt for the final HEAD is recorded
in the branch report.

Pre-existing at base `e75af030d`, identical here, not attributed to this work:
gate 43 (`check-applied-schema-deps`) is red with 8 pending BFF RPCs from the
D3-SESSION lane — this branch adds 7 pending `file_records` columns on top,
guarded fail-closed as above; gate 17's Postgres runner stops in
`bff-session-store.integration.spec.ts` (`resolves literal case-insensitive
email…`) before reaching the file suite, which is wired with a floor of 12 and
was proven standalone; `r122-verification-wiring.test.mjs` 42/1 on
`INV-VERIFY-051 … DETECTOR_MODEL`; `attendance_header_test.dart` RTL date case;
portal `tsc -p tsconfig.app.json` 2825 errors, none in touched files. The
legacy Dart SDK reflowed 980+ files under local Flutter 3.47; only the four
changed models (`create_message_dto`, `file_response_dto`,
`confirm_upload_dto`, `upload_url_response_dto`) were committed.

Rows confirmed before the migration were never inspected and no owner decision
marks them usable (CTO ruling R-LL4): they are backfilled `scan_pending` under
`scan_policy_version = 'legacy-preinspection'` with no `scanned_at`, and are
served only after a scan settles them `usable`. Owner decisions recorded: attempt cap 5,
stale claim 10 min, 4 KiB inspect, 8 s timeout and a 15-minute sweep are code
constants pending profile values. Rollout: backend `af9e2f990`+ no longer
returns `path`, so a portal bundle older than `8b017ceac` 400s on confirm until
reloaded — deploy portal and backend from the same HEAD; no released native
client depends on `path`; legacy on-device queue rows still confirm by path.
Confirmation now fails closed with `storage-etag-missing` if the provider's
`list()` omits `eTag`, so that field must be verified on the production bucket
before the migration is applied.

Not closed: assignment multipart still inserts `submission_files` through
`putStorageObject` → `getPublicUrl` with no `file_records` row and no USABLE
gate; LMS materials and document uploads likewise; `FileResponseDto.path` is
still returned on confirm/read because the course-material flow stores it;
Flutter attaches by the transitional signed `attachmentUrl`, not
`attachmentFileId`; an authorized read whose inspection is inconclusive returns
no `signedUrl`, and Flutter's foreground path then marks the upload failed
rather than retryable; the Flutter avatar reconcile PATCHes a 1-hour signed URL
into `avatar_url` (pre-existing, now visible); no `scripts/masterpiece/state.json`
round entry or graph receipt was written (live repository locked).

**Current immediate next:** verify `list()` metadata carries `eTag` on the
production bucket, then apply `20261018060000_file_ingest_lifecycle.sql` and
deploy backend + portal from one HEAD; make the not-ready read outcome retryable
in Flutter (`FileUploadOfflineException`/`touchAttempt`); switch the Flutter
chat reconcile to `attachmentFileId`; bring assignment, LMS and document
ingestion through canonical `file_records` with the USABLE gate; drop
`FileResponseDto.path` once the course-material flow keys on the file id; then
a scanner policy version under `OWNER-FILE-001`. No production action,
qualifying sweep or completion claim follows from this checkpoint.

### D3-FILE checkpoint — 2026-10-07

Branch `feature/d3-file-lifecycle`, on top of `5504e3d78`. State:
**`FIXED-NOT-LIVE`**. Eight code commits deliver the code items of the
previous "Current immediate next" in repository code, with unit, mutation,
real-database and portal/native proof. Nothing is deployed. Item order followed owner
decision D3.6 (portal-only first cohort): backend and portal first, Flutter
after. The first item of that list (verify `list()` eTag on the production
bucket, apply the file migrations, deploy) needs production authority and
remains open below.

Commits: `da07c68cf` (shared binding primitive + new clause INV-STORAGE-006),
`7397087e1` (assignment/submission evidence), `8ab9b08b5` (course materials +
download IDOR), `ef2491976` (documents + the getPublicUrl writer retired),
`ec63612c9` (`FileResponseDto.path` removed), `59dd2746c` (Flutter
`attachmentFileId` + retryable not-ready), `a23ab00f1` (the student pages
show and open their own attachments), `813c79dcf` (every evidence-binding
role reaches the upload lifecycle; found by the first battery run).

**Closed, with the clause each change satisfies.** INV-STORAGE-006 (new,
written before the fix): business evidence is the caller's own USABLE
canonical upload, named by opaque id. `requireAttachableOwnedFile` checks
tenant + uploader + category + not deleted, allows one bounded inspection,
then answers USABLE, `FILE.REJECTED` (422) or the retryable `FILE.NOT_READY`
(409). `bindFileToEntity` is one conditional UPDATE whose row lock serializes
concurrent attaches: a replay returns the one business row, and an attach to a
second resource gets `FILE.ALREADY_ATTACHED` (409). `createWithBoundFile`
does the same for create-with-file rows: it inserts and binds in one
transaction, and a lost-response replay returns the bound row.
`resolveEvidenceLinks` runs only after the domain has authorized its own
resource. It mints only for a usable record bound to that resource (or the
uploader's unbound record for pre-binding material rows), or for a key with no
record that has the retired writer's exact legacy shape (tagged
`legacy-preinspection-unscanned`). It never returns a provider path.
Domain deletes retire the bound record in the same transaction. They purge a
legacy object fail-closed. They never purge bytes behind another record's
key.

- **Assignments.** `POST /assignments/:id/files` and
  `/assignments/submissions/:id/files` take JSON `{fileId}`. Resource
  authorization runs first: grading, student ownership and the graded lock are
  unchanged. Reads stop returning `url: file_path`. The multipart writer and its
  `getPublicUrl` are gone. `GET /assignments/:id/submissions/me` now returns
  the student's own attachment views; before, it returned none, and the
  student pages read `file_name`/`file_url`, fields no backend produced, so
  attachments never rendered or opened.
- **Course materials.** Security fix: `GET /lms/materials/:id/download` signed
  `material.file_url || filePath` after only a tenant-prefix check. Both create
  routes also stored a client-supplied path or URL. Any material author could
  therefore mint a read capability for any object in the tenant, or destroy it
  by deleting the material. Now both create routes take `file_id`. The
  download route drops `filePath` and resolves through the evidence links.
  Learners to whom a material is published can now download it through
  `authorizeLmsMaterialRead`; the student page used to `window.open` the raw
  stored path. Every material read returns `file_url: null` plus `has_file`.
  `POST /lms/materials/upload` is retired.
- **Documents.** `POST /documents` takes JSON `{file_id, …}`.
  `POST /documents/upload-file` is retired. Download mints only for the bound
  record or a legacy `uploads/{tenant}/documents/` object; the old parser
  would sign any bucket named in the stored URL. Soft delete retires the bound
  record.
- `putStorageObject` is deleted. A Semgrep invariant,
  `brightpath-no-public-url-for-uploaded-evidence`, forbids `getPublicUrl` in
  the evidence modules.
- **INV-STORAGE-005 (strengthened).** No reservation, confirmation or read
  response carries the provider path; `FileResponseDto.path` and the portal
  `FileRecord.path` are removed. On the client: a confirmed upload that is not
  yet usable stays queued and retryable, and a rejected one dead-letters.
- **INV-AUTHZ-030.** The Flutter chat reconcile sends `attachmentFileId`.
  `GET /files/:id` readiness is read from `ingestState`. Foreground not-ready
  now calls `touchAttempt`, so no retry is spent and the user is told the
  upload is queued; before, it fell into the catch-all and was marked failed.
- **Portal.** Uploads confirm without entity binding. `attachWhenReady`
  retries only `FILE.NOT_READY`, on a 1/2/4/8 s backoff.
- **Role reachability (INV-AUTHZ-002, now stated in INV-STORAGE-006).** The
  first canonical battery run found a regression this lane introduced.
  `POST /files/upload-url` and `POST /files/confirm` admitted 12 roles. The
  retired multipart routes also admitted the LMS material authors
  `professor`, `associate_professor`, `senior_lecturer`,
  `assistant_lecturer`, `tutorial_assistant` and `research_assistant`, and
  the document writer `registrar`. Moving their uploads onto the lifecycle
  gave them 403 on step one. `FILE_UPLOAD_ROLES` restores exactly that union
  on both routes. `assignable-role-reachability.spec.ts` now finds every route
  whose body DTO names an uploaded file (`fileId`/`file_id`). It found five
  such routes, and it requires every role they admit to reach both lifecycle
  routes. `openapi-request-body-contract.spec.ts` pinned the retired multipart
  bodies; it now pins the opaque-id JSON bodies and asserts that the retired
  writers stay absent.

Evidence (commands run in this clone at `59dd2746c`; Node 26, Flutter 3.47.4
against the pinned 3.44.2):
- **Backend jest.** `npx jest src/files src/assignments src/lms src/academic
  src/teacher src/content src/messages src/common`: 218 suites, 3184 passed.
- **Real database.** `postgres:17-alpine`, the lifecycle suite: 18/18 (runner
  floor 12 → 18). It covers a `pg_stat_activity`-observed lock wait for two
  concurrent attaches on a proof table, the real `attachSubmissionEvidence` on
  the verbatim baseline `submission_files` table, and two concurrent material
  creates on the verbatim `course_materials` table (one row; the loser rolled
  back with `FILE.ALREADY_ATTACHED`; a later replay returns the winner).
- **Mutation proofs**, each restored byte-identical and green: about 30
  across backend, PG, portal, Flutter and Semgrep. They include bind without
  USABLE, uploader or binding condition; reads without the USABLE gate,
  binding check or legacy prefix; replay without the existing-row lookup;
  bind outside the create transaction (PG); reads returning the stored key or
  `file_path`; download signing a raw locator; DTOs accepting `file_path` or
  `file_url`; learner read without the audience predicate; delete purging a
  foreign key or not retiring; `path` reprojected; the own-submission read
  without views; portal retrying every error, sending a path or opening the
  old `file_url`; Flutter `attachmentUrl`, not-ready branch, state parsing
  and dead-letter branch; and an injected `getPublicUrl`.
- **Static gates.** `npx tsc --noEmit -p tsconfig.build.json` → 0; eslint
  clean on every touched file; `check-openapi-freshness` PASS; response-schema
  ratchet sealed with three closed omissions; semgrep invariants 0/0;
  `check-spec-traceability` PASS (243 clauses); god-files and
  unbounded-query subgates PASS.
- **Portal.** Vitest over the touched suites (including the student, teacher,
  curriculum and admin pages): 226 files / 1283 tests.
  `tsc -p tsconfig.app.json`: 2824 errors (base 2825).
- **Flutter.** `test/core/services`, `core/offline`, `features/messaging` and
  `shared`: 849 passed. `flutter analyze` on the changed files: no issues.
- **Canonical backend battery, run 1** (at `b54244d6d`): FAIL. Docker
  `test:cov`: 2 of 1736 suites and 6 of 25299 tests failed. Five were the
  stale multipart pins in `openapi-request-body-contract.spec.ts`. One was the
  research-assistant case of `assignable-role-reachability.spec.ts`, the
  regression above. Coverage 99.31 / 99.00 / 99.24 / 85.05 (lines /
  statements / functions / branches; floor 99/99/99/81). Neither suite was in
  the focused jest set. The fix is `813c79dcf`, proven by four mutations
  (upload roles not widened; a binding route admitting a role outside the
  lifecycle; an empty binding scan; a multipart document create), each
  failing and then restored byte-identical. After the fix: full local
  backend jest 1736 suites / 25308 passed; `tsc --noEmit` (full and build)
  0; OpenAPI freshness PASS (roles are not emitted); semgrep 0/0;
  traceability PASS (243).
- **Canonical backend battery, run 2.** Run at the commit that records this
  checkpoint. A receipt cannot sit inside the commit it binds to, so it is
  reported with the lane result.

Pre-existing at base `5504e3d78`, identical here, not attributed to this work:
- `npm run lint:ci` has 2 prettier errors in
  `src/auth/bff-session-lifecycle.helper.spec.ts` (same bytes and same
  prettier 3.9.6 at base).
- The portal diagnostic-identity ratchet fails at base too. It shows the
  Sentry `reporter.ts` `setLevel` identity, plus one identity whose
  message truncation flips between runs (`MarkAttendance.tsx` /
  `indexedDB.test.ts`); the diagnostics themselves are byte-identical to base.
- The legacy Dart SDK check (`regenerate_contract_apis.sh --check`) is red at
  base in this environment: the generated package resolves analyzer 14.5.0
  against build_runner 2.16.1. The SDK was therefore not regenerated. Its
  models are stale for the assignment attach DTOs, the material/document
  `file_id` fields, the retired upload routes and the removed
  `FileResponseDto.path`. Flutter calls none of these through the SDK.

Also carried over from the previous checkpoint: gate 43's pending-schema list
and gate 17's stop in the BFF PostgreSQL suite (the file suite was proven
standalone).

Product-visible consequence that needs a decision: the canonical `document`
category admits only pdf/jpeg/png. The Document Manager used to accept any
type through multipart; it now declares that list in its file input. Course
materials already had this limit through the presigned flow. Office formats are
signature-verifiable by `sig-v1`, but widening the category is a policy choice
(`OWNER-FILE-001` / release profile), not made here.

Not closed:
- Production preconditions are unchanged. The two pending file migrations
  (`20260817011000`, `20261018060000`) must be applied before this backend
  deploys, and the production bucket's `list()` must be shown to carry `eTag`.
  Deploy portal and backend from one HEAD: older portals' multipart and
  `file_path` calls now 400.
- The legacy Dart SDK is not regenerated.
- The shared-resources library (client-chosen path, `shared-resources` bucket
  served by `getPublicUrl`) and student photos (`@/lib/api/storage`) are
  outside this lane's list and still violate INV-STORAGE-003's
  client-chosen-path rule.
- The avatar reconcile still stores a 1-hour signed URL.
- Legacy `lms-materials` objects carry no material id in their key, so a
  legacy key can only be bound to its tenant.
- Pre-existing, outside INV-STORAGE-006 and unchanged here: `POST /messages`
  admits every authenticated role (`@SkipRoles`) and attaches a sender-owned
  chat upload by `attachmentFileId`. Roles outside `FILE_UPLOAD_ROLES` (for
  example `driver` or `security`) can send messages but cannot reserve the
  upload that an attachment needs. This is INV-AUTHZ-002 against the
  INV-AUTHZ-030 flow, and it needs a policy decision on which roles may
  upload.
- `FILE_UPLOAD_ROLES` is an explicit list. The reachability suite, not a
  derived union, keeps it aligned with the binding routes.
- Next tightening: `ConfirmUploadDto` still accepts client
  `entityType`/`entityId`, so an uploader can pre-set a binding at confirm.
  The attach, replay and read predicates keep that safe, and the portal no
  longer sends them, but the clause says the authorized attach binds.
- The `verification-gatekeeper` review is open (no agent runner in this lane).
- No `state.json` round entry or graph receipt was written (the live
  repository is locked by a registered check).

**Current immediate next:**
1. Production (owner authority): verify `eTag` on the production bucket's
   `list()`; apply the two pending file migrations; deploy backend and portal
   from one HEAD.
2. Pin the legacy Dart SDK generator toolchain, then regenerate through
   `regenerate_contract_apis.sh --write`.
3. Decide the `document` category formats under `OWNER-FILE-001` / the release
   profile.
4. Sweep shared resources, student photos and the avatar reconcile under
   INV-STORAGE-003/006.
5. Introduce a scanner policy version under `OWNER-FILE-001`.
6. Decide which messaging roles may reserve chat uploads (INV-AUTHZ-002 /
   INV-AUTHZ-030), then align `FILE_UPLOAD_ROLES` or the messaging route.

No production action, qualifying sweep or completion claim follows from this
checkpoint.

### D3-FILE checkpoint — 2026-10-07 (independent review fixes)

Branch `feature/d3-file-lifecycle`, on top of `be06362e6`. State:
**`FIXED-NOT-LIVE`**. An independent reviewer found two major and five minor
defects in this lane's commits. Each is fixed in code with tests and mutation
proofs, except the format/size policy, which needs an owner decision and is
recorded below. Nothing is deployed.

Commits: `05181fd3e` (upload file names; new clause INV-STORAGE-007),
`b6266c962` (course-material attach no longer reuses an Idempotency-Key),
`c2400beca` (teacher edit form reads the attachment view), `20262b140`
(assignment pickers offer only backend-admitted types), `07cda899f` (legacy
material purge guard, submission replay pin, stale comments), `5beaa5e41`
(legacy Dart SDK regenerated with the pinned toolchain).

**Findings and what changed.**
- **Major: everyday file names failed at the first upload step.** The
  reservation DTO admitted only `^[a-zA-Z0-9_\-.\s]+$`, so `Essay (1).pdf`,
  `John's essay.docx`, `Résumé.pdf`, `Q&A notes.pdf`, `chapter#2.pdf` and
  every non-Latin name got 400 before any byte moved. INV-STORAGE-007: the
  name is display metadata. The DTO refuses only empty names, control
  characters and path separators. The server keeps the user's name for
  display (NFC; bidirectional and zero-width formatting stripped; whitespace
  collapsed; bounded by code point), and only a 1–16 character
  ASCII-alphanumeric extension can enter the server-chosen key. A second
  defect surfaced while proving it: storage-js 2.111.0 double-encodes the
  signed URL's `download` name (`Essay (1).pdf` was saved as
  `Essay %281%29.pdf`), so the disposition is now a transport-safe rendering.
  A test round-trips every rendering through the library's exact encoding.
- **Major: the course-material dialog broke its own retry.** It sent one
  `Idempotency-Key` on every `POST /course-materials` attempt. The global
  interceptor marks any handler error, including the retryable
  `FILE.NOT_READY`, as INDETERMINATE, so the next attempt got 409
  `IDEMPOTENCY_OUTCOME_INDETERMINATE`, the dialog aborted, and for admins it
  deleted the upload. The header is gone: the file binding is the attach's
  idempotency, and INV-STORAGE-006 now says so. The interceptor is unchanged.
  The dialog test now runs the real `attachWhenReady` against a model of the
  interceptor.
- **Minor: the teacher edit form** read `file_name`/`file_url`/
  `storage_path`, which the read never returns (blank names, blank Download
  tab; the type checker had flagged it). It now renders `name`, opens only the
  minted `url`, and disables Download while `url` is null. The dead
  `AssignmentInstructions` copy and its test are removed.
- **Minor: legacy material purge.** A legacy `lms-materials` key names no
  material, and older routes stored client locators, so deleting one material
  could purge bytes another still served. The purge now first proves no other
  material in the tenant references the object. The clause also records,
  honestly, the pre-binding exception: an uploader can still bind an unbound
  pre-binding record to a new resource until a backfill binds those records.
- **Minor: test strength.** The submission replay lookup's `submission_id`
  predicate is pinned in the unit spec and proven on PostgreSQL.
- **Minor: stale comments** about the retired `getPublicUrl`/multipart
  writers are rewritten.
- **Minor: legacy Dart SDK.** With Dart 3.12.2, the Dart that Flutter 3.44.2
  ships, the generator resolves. The check genuinely fails at `5504e3d78` (4
  stale files from earlier D3-FILE commits) and at `be06362e6` (4 missing, 11
  stale). It passes after `regenerate_contract_apis.sh --write`. The whole
  diff was reviewed.
- **Picker part of the first major:** the student dropzone used to accept
  every type when no teacher type mapped, and the teacher dropzone offered
  `image/*`. Both now use one list mirrored from the backend `assignment`
  allow-list. A drift test reads the backend DTO (INV-CONTRACT-006 records
  the copy).

**Corrections to the section above.**
1. Its product-visible paragraph disclosed only the `document` type list.
   The full set of policy changes this lane made by moving writers onto the
   canonical categories:
   - **Assignment and submission attachments.** Before: any type (unsafe
     types downgraded) up to 50 MB. Now: pdf, jpeg, png, webp, gif, doc,
     docx, xlsx and pptx up to 50 MB. text/plain, zip, ppt, xls, mp4, csv and
     odt are refused.
   - **Document Manager.** Before: any type up to 50 MB. Now: pdf, jpeg and
     png up to 25 MB.
   - **Course materials.** Unchanged; they already used `document`.

   All three are pending owner decisions under `OWNER-FILE-001`, not widened
   here: `sig-v1` has no signature for text/plain. The filename rule is no
   longer a restriction (INV-STORAGE-007).
2. "Red at base in this environment" for the legacy SDK described a Dart
   3.13.3 resolution failure, not the gate. The stale output was real (see
   above).
3. "The portal retries only FILE.NOT_READY" was false for the course-material
   dialog until `b6266c962`.

Evidence (commands run in this clone):
- **Backend jest (focused).** `npx jest src/files src/assignments src/lms
  src/academic src/teacher src/content src/messages src/common
  src/auth/assignable-role-reachability.spec.ts
  src/openapi-request-body-contract.spec.ts`: 222 suites, 3353 passed.
- **Real PostgreSQL.** The lifecycle suite on `postgres:17-alpine` in an
  isolated container: 20/20. Two new cases (a submission never replays onto
  another submission's row; a legacy material object is purged only by its
  last reference, and another tenant's row is not a reference). Runner floor
  18 → 20.
- **Mutation proofs**, each restored byte-identical and then green:
  - DTO back to the ASCII rule: 18 fail.
  - Raw extension in the key: 7 fail.
  - Raw disposition name: 2 fail.
  - Bidi overrides kept: 2 fail.
  - Service persisting the raw name: 2 fail.
  - Portal rewriting the name: 5 fail.
  - Stable Idempotency-Key restored: 3 fail, including the NOT_READY journey.
  - Teacher form reading `file_name`: 1 fails; Download not gated on `url`:
    1 fails.
  - Empty dropzone accept: 4 fail; portal-only MIME type: 3 fail; teacher
    `image/*`: 1 fails.
  - Purge probe removed: 5 unit + 1 PG fail; probe without tenant: 4 unit +
    1 PG; probe matching itself: 4 unit.
  - Replay lookup without `submission_id`: 1 unit + 1 PG fail.
- **Static.** `npx tsc --noEmit` and `-p tsconfig.build.json` exit 0; eslint
  clean on every touched file. `lint:ci` shows only the 2 pre-existing
  prettier errors in `bff-session-lifecycle.helper.spec.ts`. OpenAPI
  freshness PASS. Mobile SDK and legacy SDK checks PASS under Dart 3.12.2
  (gate [27]). Semgrep invariants 0/0. Spec traceability PASS (244 clauses).
  Assertion-free ratchet 2491 (baseline 2497).
- **Local gates.** [1]–[5], [8], [10], [11], [25]–[27], [33], [34], [34b],
  [36], [42], [44], [46], [49], [52]–[54] and [56] PASS. [41] (product owner
  authority must stay pending), [43] (8 RPC / 3 table / 33 column pending,
  baseline 0/3/26), [57] (`.agents` skill symlinks; this clone also carries
  ignored Flutter `ephemeral` symlinks) and [35] (masterpiece graph scripts)
  fail with the same detail at base `5504e3d78`. They are not attributed to
  this work.
- **Portal.** Vitest over the courses, library, teacher, storage, services,
  API, student, teacher-page, admin, curriculum and hooks suites: 737 files /
  8090 tests. `tsc -p tsconfig.app.json`: 2821 (was 2824). A full normalized
  diagnostic diff shows only removals, plus the known `indexedDB.test.ts`
  truncation flip.
- **Canonical backend battery.** Run once, at the commit that records this
  checkpoint. A receipt cannot sit inside the commit it binds to, so it is
  reported with the lane result.

Not closed (owner or production authority unless noted):
- Production preconditions are unchanged: the two pending file migrations, the
  bucket `list()` eTag check, and one-HEAD deploy of backend and portal.
- The `OWNER-FILE-001` decision on `assignment`/`document` formats and sizes.
  Widening means changing the backend list, adding `sig-v1` signatures and
  updating the picker mirror together.
- A backfill that binds pre-binding records to the rows that reference them
  closes the recorded INV-STORAGE-006 exception.
- Carried from above: the shared-resources/student-photo/avatar sweep, a
  scanner policy version, messaging upload roles, `ConfirmUploadDto`
  entity fields, the verification-gatekeeper review, and the `state.json`
  round entry and graph receipt.

**Current immediate next:**
1. Production (owner authority): verify `eTag` on the production bucket's
   `list()`; apply `20260817011000` and `20261018060000`; deploy backend and
   portal from one HEAD.
2. Decide `assignment` and `document` formats and sizes under `OWNER-FILE-001`.
3. Write and review the pre-binding backfill migration (owner applies).
4. Sweep shared resources, student photos and the avatar reconcile under
   INV-STORAGE-003/006.
5. Introduce a scanner policy version under `OWNER-FILE-001`.
6. Decide which messaging roles may reserve chat uploads (INV-AUTHZ-002 /
   INV-AUTHZ-030).
7. Optional: serve the upload policy from the API so the portal picker copy
   goes away (INV-CONTRACT-006).

No production action, qualifying sweep or completion claim follows from this
checkpoint.
