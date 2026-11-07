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
- Current loop: no CODE-CONVERGED receipt; convergence follows the stopping
  condition in `docs/architecture/MASTERPIECE_WORKFLOW.md` (INV-VERIFY-053). Formal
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
| C1 | Establish CODE-CONVERGED receipt for the release profile | D1–D5, H2, current canonical battery | Ledger CLOSE conditions met for every profile module, and a fresh-process Tier A receipt on one commit (INV-VERIFY-053) |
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
