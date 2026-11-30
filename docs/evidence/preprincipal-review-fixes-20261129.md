# Pre-principal admission branch: fixes for the independent security review (2026-11-29)

Branch `feature/preprincipal-admission-20261129`. Review of record:
`docs/evidence/review-preprincipal-20261129.md` (in the review clone
`w-review-preprincipal-1128`): 0 high, 2 medium, 5 low. CTO decisions of
2026-11-29 12:58 CST. One commit per finding (test and fix together), the
reviewer's scenario first; paths are under `backend/src/`.

Readings taken (standing clarifications (d)/(e), one line each):

- Reading R1 (F3): only a non-HTTP error becomes the registered 503; every
  `HttpException` keeps its status (a 401 refusal stays 401 and clears the
  cookie), so no status a client receives today changes except 500 -> 503.
- Reading R2 (F5): "one predicate" means `presentedCredentials` (any
  `Authorization` header is non-cookie credential material, as the channel
  guard already read it) plus `hasSessionCookie` (the cookie as
  `BffHttpPolicy.sessionHandle` reads it). Cookie plus any Authorization is the
  one ambiguous 403, `Ambiguous credentials`.
- Reading R3 (F6 ii): the signed text names the initiator but not the moment, so
  nothing is built (see F6).

Wire-shape changes: none. No controller, DTO or OpenAPI change; `openapi.json`
and the Dart SDK are untouched. Three server-log cause tokens are added to
`PreprincipalUnavailableCause`: `identity_provider_probe_succeeded`,
`refresh_unclassified_failure`, `logout_unclassified_failure` (log only).

## F2 first: the quoted clauses (read before the fix; nothing forbids it)

`INV-SEC-020` (PLATFORM_INVARIANTS_SPEC.md, "Primary-authentication failures
MUST remain identity-opaque"): "A failed primary-authentication attempt MUST
return and render one stable, generic credential-failure outcome regardless of
whether the identifier exists, the account is disabled, or the provider supplies
other identity-sensitive diagnostic detail."

`INV-SEC-082` ("An identity-sensitive refusal MUST NOT be distinguishable by
latency"): "When the work a refusal performs depends on whether the protected
identifier exists ..., the operation MUST equalise the branches: either every
refusal performs the same fixed-cost work, or every refusal finishes no earlier
than one documented floor measured on a monotonic clock from before the first
identity-dependent step. ... work that only the existing-identifier branch
performs and that cannot be padded MUST be detached from the response. Identical
status and body are necessary but not sufficient." Falsified by: "an
unknown-address sign-in refusal that returns after one query while a registered
address's refusal also pays a provider password verification, with no floor or
dummy work between them".

`RELEASE-AUTH-AC-006` (ADR-007, "Full execution envelope"): "... a
Bearer-authenticated request to an operation that names only `BFF_SESSION` is
denied at stage two with the registered 503, and a request carrying both cookie
and Bearer stays rejected as ambiguous (ADR-005)." ADR-007 section 7: "the email
a sign-in request carries identifies only the account whose password is
checked"; "Missing, corrupt, stale or ambiguous authority denies the dependent
operation".

No signed sentence permits a known address to answer 503 while an unknown one
answers 401 during an outage; INV-SEC-082 names "the same fixed-cost work" as
the first remedy; no sentence forbids a provider call against a fixed address
(the ADR says nothing about calls made for an address that is not one account).
So the fix was built.

## F1 (medium) Ingress admitted the three on a STAGED cohort manifest

Clause: INV-AUTHZ-043 (one deterministically selected manifest; ADR-007 section
6: the three are "served by the cohort-free ENABLED PUBLICATION baseline ... and
by no other manifest"; AC-006 state oracle).

Scenario (reviewer's S1): no baseline, or baseline SUSPENDED / REVOKED / past its
window, with a STAGED cohort manifest that lists the three: ingress passed and
the caller saw the handler stage instead of the registered 503. Here the log
reason on the old rule was `NO_MATCH` (stage two), not `NOT_ENABLED`.

Fix: `release-authority-decision.helper.ts` `opensIngress`: for the three
execution ids only an in-window manifest with `state === 'ENABLED'`,
`cohort === null` and verified `scope_kind === 'PUBLICATION'` opens ingress;
every other operation keeps the old rule (ENABLED or STAGED, in window, lists
it). Sweep: no other reader of the ingress rule (`grep "=== 'STAGED'"` shows
the selector and transition edges only).

Tests: `release-authority/adr007-preprincipal-ingress-baseline-only.spec.ts`
(real ReleaseAdmissionGuard, gate, registry): five scenarios (no baseline +
STAGED cohort; no baseline + ENABLED cohort; baseline SUSPENDED / REVOKED / past
window, each + STAGED cohort) x sign-in, refresh, logout: 503, reason
`NOT_ENABLED`, no handler; and answer, headers, body and log byte-identical to
"nothing staged"; the ENABLED baseline, with or without a STAGED cohort, still
admits.

Mutation (old rule put back): `Tests: 30 failed, 6 passed, 36 total`; restored:
`Tests: 36 passed, 36 total` (42 with the F7 cases).

## F2 (medium) Account oracle while the provider or session store is down

Clause: INV-SEC-020 and INV-SEC-082 (quoted above); AC-006.

Scenario (S3): provider down, same request: known address 503, unknown 401,
ambiguous (2 rows) 401; the same for a session-store outage.

Fix: `auth/bff-account-probe.helper.ts` `probeDependencies`: an unknown or
ambiguous address calls `store.probeAvailable()` (new, read-only
`SELECT * FROM public.bff_read_session(<random uuid>::text)` inside the same
`requireAppliedSchema` guard and the same redacting `query`) and then the
provider password call against ONE constant, `account-probe@brightpath-probe.invalid`
(reserved `.invalid` domain, fixed constant password, never the submitted
address). Any answer but unavailability is discarded; a 401 is the expected one;
a success cannot exist and is treated as unavailability with the log token
`identity_provider_probe_succeeded`. Then `denied()` as before. The timing floor
(`padToLoginFloor`) is untouched; the log carries the cause token only, never an
address or an account id.

Tests: `auth/adr007-preprincipal-account-oracle.spec.ts` (real intake gate,
guards, controller, lifecycle, `BffSessionStore` over a `$queryRaw` double,
`BffProviderExchange` over a fetch double, the shipped filter): provider down
and store down: 503 `RELEASE_AUTHORITY_UNAVAILABLE` and identical `seen()` for
known, unknown, ambiguous; both up and a wrong password: 401 identical for all
three; the unknown branch makes exactly one provider call to the fixed
`.invalid` address, never the submitted one and not the password; the fixed
address and the submitted address are in no log line, no query other than the
lookup, no body; a provider success for the reserved address gives 503 with its
own token; the real `PasswordLoginBudget` charges the same scopes, limits and
windows for known, unknown and ambiguous. Existing specs that encoded "unknown
address: no provider call" were changed, not removed (lifecycle spec, timing
spec: the elapsed time of the slow-lookup case now includes the provider call;
sandbox store doubles gained `probeAvailable`).

Mutation (probe call removed): `Tests: 5 failed, 2 passed, 7 total`; restored:
`Tests: 7 passed, 7 total`.

Open points for the CTO (honest limits):

1. Cost: one extra provider password call per unknown or ambiguous address.
   The login budgets are charged before the lifecycle and are unchanged.
2. If the provider rate-limits by email address, repeated probing of the one
   fixed address could make unknown addresses answer 503 while known ones answer
   401: a new oracle. GoTrue's password grant limits per IP, which the probe
   shares with the known branch, but this is not proven here.
3. The probe reads `bff_read_session`; the known branch writes
   `bff_begin_login`. A fault of only `bff_begin_login` (a partial grant) would
   still differ. Same schema guard and same service_role, not the same function.
4. Timing is read from code and from the injected-clock spec; not measured.

## F3 (low) Refresh answered 500 with a clearing Set-Cookie for a non-HTTP error

Clause: INV-SEC-025 (outage versus lost credentials must be distinguished: an
unavailability does not clear the session) and AC-006 (every 503 of the three
is the one registered refusal, no `Set-Cookie`).

Fix: `auth/bff-session-lifecycle.helper.ts` `classified()`: a failure that is
not an `HttpException` becomes the registered 503 with `refresh_unclassified_failure`
(refresh, before the claim and inside it) or `logout_unclassified_failure`
(logout, a sibling with the same defect: a 500). The classification runs before
`onEnded`, so no clearing cookie goes out. A 401 refusal after the claim still
ends the session and clears the cookie (reading R1).

Tests: `auth/adr007-preprincipal-refresh-unclassified.spec.ts`: refresh, logout
and sign-in plain-Error cases are the same 503, no Set-Cookie, own log token,
`seen()` equal to the sign-in sibling; a plain Error from `load` or
`claimRefresh` is the same 503 and `onEnded` is not called; the real refusal
(token of another account) is 401 with `Max-Age=0`. The two new causes were also
added to `CAUSES` in `adr007-preprincipal-503.spec-helper.ts`, which the
single-body and log-token specs iterate.

Mutation (old catch put back): `Tests: 3 failed, 2 passed, 5 total`; restored:
`Tests: 5 passed, 5 total`.

## F4 (low) Bearer-alone 503 also covers five ceremony routes

Clause: NEW-CLAUSE (no invariant names the route set of a Bearer-alone refusal).
General clause text for the CTO: "A refusal that an ADR states for named
operations MUST be applied to exactly those operations, or the wider set MUST
be named in the code that applies it and pinned by a spec that fails if the set
changes."

Verified still true: `@BffRoute('login')` is on sign-in, provider start and
callback, recovery start and complete, setup complete.

Change: the comment in `auth/bff-intake.gate.ts` now says exactly which routes
the refusal covers (those six, plus refresh and logout in mode `handle`) and that
the five ceremony routes are a deliberate fail-closed widening. Behaviour is
unchanged (fail closed). `auth/adr007-bearer-alone-ceremony-routes.spec.ts`
(real gate, real controllers, shipped filter) pins, on each of the five: the
registered 503 for Bearer alone with and without Origin, byte-identical across
the five; cookie plus Bearer stays the ambiguous 403; a cookieless request
without Origin is the 403 `Web session request refused`; cookieless with Origin
and Fetch Metadata reaches validation (400, not 503); a request with the cookie
and no Bearer is the same 403 as before.

Mutation (refusal removed from the login branch): `Tests: 10 failed, 25 passed,
35 total`; restored: `Tests: 64 passed, 64 total` (with the existing Bearer-alone
spec).

For the second amendment (carried over by the CTO), readings: (a) the ADR's
sentence is "any of the three"; the code also refuses Bearer-alone on five
routes the ADR admits no id for. Reading 1: keep it (fail closed; no native
caller of these routes was found by the reviewer in `packages/dart-sdk` or
`apps/flutter`). Reading 2: narrow it to the three ids (a Bearer request to a
ceremony route then returns the 403 of the anonymous proof, as before this
branch). The amendment should say which, and name the ceremony routes' answer
to a Bearer request, because an unsigned widening is otherwise decided by code.

## F5 (low) The two cookie predicates disagreed

Clause: NEW-CLAUSE. General text: "A request property that two guards both
refuse on (here: credential presence) MUST be computed by one exported
function, so no shape is ambiguous to one guard and not to the other."
(ADR-005 / ADR-007 section 7: cookie plus Bearer is "refused as ambiguous
first".)

Reviewer's shapes (cookie name with a space before `=`, no `=`, bare `Bearer`,
`Basic`) answered `Web session request refused` from the policy; now all give
`Ambiguous credentials`. Fix: `auth/bff-http-policy.helper.ts` exports
`cookiePartName` and `hasSessionCookie` (and `sessionHandle` uses the former);
`common/guards/credential-channel.guard.ts` `presentedCredentials` uses
`hasSessionCookie`; `assertUnambiguousCredentials` in `auth/bff-intake.gate.ts`
calls `presentedCredentials` (its regex is gone). Sweep: no other
`__Host-bp_session` parser (`provider-custody-cookie.helper.ts` reads another
cookie).

Behaviour note (reading R2): the always-registered `AmbiguousCredentialGuard`
runs on every route, so a request with the portal cookie and a non-Bearer
`Authorization` (Basic) is now the ambiguous 403 on every route; before, only a
`Bearer ` header was. A request with that cookie name and Basic auth does not
occur from a real client.

Tests: `auth/adr007-credential-predicates.spec.ts`: eight shapes through both
call sites (they agree) and through sign-in, refresh and logout over HTTP;
Basic alone and an empty `Authorization` alone stay the registered 503.

Mutation (old predicates put back): `Tests: 16 failed, 23 passed, 39 total`;
restored: `Tests: 39 passed, 39 total`.

## F6 (low) Baseline selection and succession

(i) Clause: INV-AUTHZ-043 (selection only by the cohort-free `ENABLED`
`PUBLICATION` manifest; ADR-007 section 6, D10-3: a cohort-free TENANT manifest
is never served). Verified true: both readers selected by `cohort_id: null`.
Fix: `release-authority-store-transition.helper.ts`
`verifiedPublicationBaselines` (a measured TCB module, so the function lives there
and the unmeasured `release-authority-cohort-baseline.helper.ts` imports it; a
separate new module failed `tcb-import-closure.spec.ts`, whose allowlist is
shrink-only): reads the target's cohort-free
activations, re-verifies each stored body under the live policy, keeps those
whose verified scope is `PUBLICATION`; a row that does not verify stays as
`null` (cannot be shown to be of another scope: denies); more than 64 rows
denies. `admittedCohortBaseline` (non-terminal states) and `enabledBaselines`
(replaced by the shared function, `ENABLED`) both use it. Tests in
`adr007-preprincipal-containment.spec.ts` and `adr007-preprincipal-order.spec.ts`:
a cohort-free TENANT manifest in each non-terminal state beside the baseline
neither counts nor makes it ambiguous (admission reads the baseline;
`DISABLED -> STAGED` commits); a TENANT manifest alone is no baseline; two
PUBLICATION baselines beside a TENANT one stay ambiguous; an unverifiable row
reads null; 65 rows read null. Mutation (scope filter removed): `Tests: 6
failed, 38 passed, 44 total`; restored: `Tests: 44 passed, 44 total`.

(ii) Succession: nothing built (reading R3). Every signed sentence on the
subject, in full:

- D-CP-3 (ADR-007): "Expiry and supersession happen only by server clock and
  admitted successor, with no other initiator." (repeated in the
  "Owner disable" line of the settled list: "while expiry and supersession
  happen only by server clock and admitted successor.")
- Section 5 edge list: `DISABLED -> STAGED | REVOKED | EXPIRED | SUPERSEDED`;
  `STAGED -> ENABLED`; `STAGED -> DISABLED | REVOKED | EXPIRED | SUPERSEDED`;
  `ENABLED -> SUSPENDED | REVOKED | EXPIRED | SUPERSEDED`;
  `SUSPENDED -> ENABLED | REVOKED | EXPIRED | SUPERSEDED`.
- "`REVOKED`, `EXPIRED` and `SUPERSEDED` are terminal for that manifest
  version. Restoring old behavior requires an admitted successor manifest (which
  may bind the prior artifact set) and anti-rollback approval; a terminal row is
  never resurrected."
- D10-6 (as quoted by the ADR): "emergency-disable may also REVOKE (terminal; a
  successor manifest and anti-rollback approval restore service)".
- The control-plane table, `control-plane:release-authority.transition`:
  "revoke/expire/supersede, only along section 5 edges".
- Section 6: "The database uses serializable/CAS admission plus
  exclusion/uniqueness rules so concurrent transitions cannot create overlapping
  selectable manifests."

The signed text names the initiator (the server, on an admitted successor) but
defines neither WHEN the predecessor becomes `SUPERSEDED` nor what makes a
manifest a "successor" (the manifest field `predecessor` appears only in a field
list). Candidates: (1) at admission of the successor (a `DISABLED` row): ends
service with no owner enable and no successor serving; (2) in the transaction
that moves the successor to `ENABLED` (needs the owner receipt it already needs):
atomic handover, but then the successor's selection must tolerate two
non-terminal cohort-free PUBLICATION rows until that commit, and who is the
"successor" (`predecessor_digest` equality, or the next `sequence`) is open; (3)
at the predecessor's `expires`: the server clock case, which leaves the overlap
window as today. The exact gap for the second amendment: one sentence saying
"when a cohort-free PUBLICATION manifest P2 whose predecessor is P1 goes
`STAGED -> ENABLED`, the server moves P1 from `ENABLED` (or `SUSPENDED`) to
`SUPERSEDED` in the same serializable transaction, and a failed enable leaves P1
unchanged", plus whether `P2.predecessor_digest` must equal P1's digest.
Consequence today (unchanged, fails closed): while the old baseline is
non-terminal every new cohort admission answers `COHORT_BASELINE_UNRESOLVED`
once a second PUBLICATION baseline is admitted, and the owner must
`REVOKE` the old one (the only path to a terminal state that exists). If (2) is
signed, the real-PostgreSQL race the CTO must run: two concurrent enables of
different successors of one baseline, and an enable of the successor concurrent
with a `DISABLED -> STAGED` of a cohort (both under Serializable plus the fence
`generation` compare-and-set; PGlite does not prove the isolation).

## F7 (low, design) Logout is not served while the baseline is not ENABLED

Signed behaviour; no code change. Clause: INV-AUTHZ-043 (a non-probe route is
admitted only through one selected manifest that enables its id). Pinned by the
F7 cases of `release-authority/adr007-preprincipal-ingress-baseline-only.spec.ts`:
with the baseline SUSPENDED, DISABLED, STAGED, REVOKED or past its window, a
logout answers the registered 503 at stage one, the handler never runs, no
`Set-Cookie`; with the baseline ENABLED it is served. Mutation (pre-F1 ingress
rule): `Tests: 1 failed, 36 skipped, 5 passed, 42 total` (the STAGED-baseline
case); restored: `Tests: 42 passed, 42 total`.

What a person on a shared device cannot do during a suspension: end their own
server session. The cookie stays in the browser and the server session stays
alive until its idle expiry; nothing in the portal can revoke it (refresh and
every protected call are refused too). The second amendment proposes "logout
always served" (the revoke of the session in hand needs no tenant data and
never widens authority); until it is signed this is the behaviour.

## Checks (run on this tree after the last code commit)

- `cd backend && NODE_OPTIONS=--max-old-space-size=6656 npm run build`: both PASS
  lines (artifact: 7725 source modules; catalogue: count=3302), `BUILD_EXIT=0`.
- `npx tsc --noEmit -p tsconfig.build.json | grep -c "error TS"`: 0.
- prettier and `eslint --max-warnings=0` on every changed backend file: clean.
- vacuous ratchet: `backend vacuous tests: 27 (baseline 27)`, PASS (it read 29
  and 28 before two guarded assertions of the new specs were made
  unconditional; the baseline was not touched).
- `bash scripts/semgrep-invariants-ratchet.sh`: `semgrep invariants: 0 findings
  / 0 fingerprints (baseline 0 / 0)`, PASS. A first run reported one scan
  timeout under load in an unrelated file (`financial.service.spec.ts`) and was
  refused as a partial scan; the second run was complete.
- `node scripts/check-spec-traceability.mjs | tail -1`: PASS. `gitleaks git
  --redact --log-opts "origin/dev..HEAD"`: no leaks found.
- `npx jest src/release-authority src/auth src/common/guards --maxWorkers=2`:
  `Test Suites: 431 passed, 431 total`, `Tests: 5375 passed, 5375 total`. An
  earlier run of the same command (before the TCB-closure fix below) failed
  `tcb-import-closure.spec.ts` (a new unmeasured module imported by a measured
  one); a later run reported `1 failed` suite with all 5354 tests passing and no
  failing test (a suite that did not run, not identified, under load); the last
  run is clean.
- `npx jest -c jest.repo-contract.config.js --silent`: `Tests: 246 passed, 246 total`.
- Not run: real PostgreSQL (nothing here touches it: F6 (ii) was not built);
  the canonical backend verification runner (docker is excluded by the task);
  Flutter and portal (no change).
