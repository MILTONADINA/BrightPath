# Pre-principal release-authority integration (2026-11-29)

Branch `feature/preprincipal-admission-20261129`. Integration only: no behaviour was written or changed. Head line = `w-gap1-503-followups`; the practice line (`pkg/practice`) and the residuals line (`pkg/raresid`) were cherry-picked in; `origin/dev` was merged last.

## (a) Commits in order (oldest first, `git log --reverse --no-merges origin/dev..HEAD`)

Head line first (ends at 45aefd64f6), then the 7 practice commits (5c7a3c7133 .. 84b87471fc, now f3a9077fe8 .. 5eac24dc6a), then the 2 residuals commits (231a9d9755 -> a8467f70ea, f4b6fd838c -> f5f9984058), then the merge of origin/dev.

```
164ff4cb5b fix(release-authority): a cohort could be STAGED while its target had no ENABLED baseline
53e7ba5b79 fix(release-authority): a cohort manifest was admitted with no baseline to contain
b9244137e8 fix(release-authority): sign-in, refresh and logout had no fixed-label execution identity
528afb24f1 test(release-authority): prove AC-012's per-manifest receipt still refuses ENABLED everywhere
12e9d74736 docs(evidence): record P2 gap 1 part B: order, containment, fixed label, AC-012 proof
4cd226c890 fix(release-authority): a Bearer alone on a portal-only operation answers the registered 503
f614b9c4e4 fix(release-catalogue): separate profile-scope kind from authentication class
e11f2beaf2 fix(release-authority): a cohort could not list its baseline's PUBLICATION set
6ffa2f109e fix(release-authority): a PUBLICATION baseline was admitted without sign-in, refresh or logout
f9491c99c8 fix(release-authority): a cohort lacking sign-in, refresh or logout could be admitted
26998370cd fix(release-authority): a baseline's PUBLICATION value was never bound to its deployment target
9e0ad3c7fe fix(release-authority): T3 (ii)/(iii) compared catalogue ids where manifests list execution ids
ac9279224b test(release-authority): the race battery's cohort target uses a real PUBLICATION baseline
a04b853a23 docs(evidence): record P2 gap 1 part D: scope rule narrowed, T3 (ii)/(iii), T1; race assertion and practice generator stopped for the CTO
e5fce04d7d docs(adr007): explain gap1 code-text conflicts with signed quotations and assertion costs
83b594de21 fix(release-authority): the three PRE_PRINCIPAL ids were listed twice and admission reached them through the unmeasured catalogue entries
55ada52c90 fix(release-authority): a tenant added to a pilot was asserted to narrow, and cohort authority credited the three PRE_PRINCIPAL operations to the coh
6640aad942 fix(release-authority): tier two served business baselines; selector refusal mutation and staged-cohort gate tests prove D10-3
0b98d6dacf fix(practice): SQL staged an unreceipted cohort; generated-state refusal mutation and signed TEST fixtures preserve positive proofs
245fb38110 fix(release-authority): ENABLED ignored artifact response proof; built-artifact producer and twelve failing T2 guard mutations prove refusal
d4ed8be8e3 feat(auth): a server-held key derives the ADR-007 §7 subject reference; a missing or short key refuses sign-in and refresh
ba84207ba2 feat(auth): sign-in and refresh answer only the subject reference and the CSRF token; refresh ends the session when the tenant link is gone
85e1f19542 feat(portal): compare the ADR-007 §7 subject reference and read the principal from the status read
e72bc20a39 docs(evidence): P2 gap 1 part A record: what each ADR-007 §7 sentence changed, its tests and mutation proofs
6b65272dee fix(auth): the channel guard answered a second 503 body (an oracle) and status/logout hid their 503; refusal-body spec and documented-503 spec prove 
6368e72a1b test(portal): the sign-in challenge test read fetch calls through an 'as unknown as' cast; a typed fetch double removes both casts and the 15 tests s
d4d999a013 test(selfhost): staging proofs read principal.userId from the sign-in answer, which now carries only the subject reference; they now compare the refe
592061cdcf docs(env): the backend env templates did not name BFF_SUBJECT_REFERENCE_KEY, so an operator could not learn why sign-in answers 503; a template spec 
9d784f5826 fix(release-authority): the response-proof producer drove a runtime shape part A removed and so refused the real build; it now uses the artifact's ow
84b9882652 test(release-authority): nothing proved by behaviour that version check, contact, the OAuth callback and status are refused while the three are admit
1f40227ac3 docs(evidence): P2 gap 1 integration record: what came in, the two conflicts, items 4a-4f with the quoted ADR lines, wire-shape list and what is left
b4bdfd46b8 test(release-authority): nothing proved every built route but the three is refused without a principal; a gate census over the 3212 built HTTP routes
bc84b4307e test(auth): nothing proved the OpenAPI schema of the three pre-principal operations; the document built from the real controller has only subjectRefe
7b933b5bc1 test(release-authority): removing the proof-to-artifact digest comparison left every test green because the evidence-digest check refused first; a se
be54a97521 test(auth): FINDING, red on purpose: a missing subject-reference key answers a 503 body that differs from the registered RELEASE_AUTHORITY_UNAVAILABL
0370d3bcf7 docs(evidence): independent verification of gap 1 integration: verdict ACCEPT_WITH_CHANGES, claim 6 refuted (key-missing 503 body differs from the re
dc94e9b925 test(auth): RED on purpose: 19 of 27 causes of a pre-principal 503 (key missing, provider down, identity lookup, session store, schema pending, throt
f6ddfcb136 fix(auth): every 503 of sign-in, refresh and logout is the one registered RELEASE_AUTHORITY_UNAVAILABLE refusal; the cause only reaches the server lo
0a0949eecd test(auth): each of the 22 pre-principal 503 causes writes exactly one log token of its own and no log line carries the key, a raw account id, an ema
3cc5d5b5a7 docs(evidence): gap 1 single 503: enumeration of every 503 reachable from sign-in, refresh, logout and status, the CTO decision, mutations, and what 
6792449fb5 test(auth): the single-503 harness passes eslint --max-warnings=0 (no require import, no async without await, typed server handle); 49 passed in adr0
8564492182 fix(auth): a Bearer token with no portal cookie got 403 (sign-in) or 401 (refresh, logout) from the intake gate before the registered 503; the gate n
cf695e28cb fix(scripts): the pre-principal response fixture and producer still modelled the old second 503 body (Authentication is unavailable) and accepted any
47d93b74ca test(auth): a refresh lost to the provider keeps its cookie on the 503; the next three requests with it are the same plain 401, with one claim, no fi
c00b2f3334 test(auth): the two login-budget 503s (budget variables unbound, throttler storage down) had no test of their own; each is now driven through the rea
45aefd64f6 docs(evidence): gap 1 follow-ups (Bearer alone, fixture, lost refresh cookie, budget 503s) and the harness type fixes (sessionId UUID, values argumen
f3a9077fe8 fix(practice): the generated practice policy could never verify a WIDEN owner receipt: authorizeTransition narrows to RECOVERY_ROOT keys and then nee
d47c2d6f2d feat(practice): nothing could build the cohort-free PUBLICATION baseline a target must enable first (prerequisite 4); practiceBaselineBody/Contract l
10bd7d50f8 feat(practice): the practice flow never produced or supplied the pre-principal response proof (prerequisite 5); the generator now measures the built 
59b3a7dfb9 feat(release-authority): the control plane could run no transition at all (prerequisite 6): no operator-session adapter existed. OperatorSessionContr
c0cb786096 test(practice): README said production mode cannot sign anyone in; prerequisite 8 unchecked. practice-production-signin.spec.ts boots the generator's
608df49582 test(practice): nothing proved the whole practice path end to end. practice-path-to-enabled.repo-contract.test.ts generates the practice root in memo
5eac24dc6a docs(evidence): practice path to ENABLED: per prerequisite the ADR lines, what was built and the test results; items 6 (operator-session owner and pr
a8467f70ea test(release-authority): measured TCB modules value-import 24 unmeasured modules and nothing enforced the closure; an import-closure spec with a shri
f5f9984058 docs(evidence): row 67 closed with a closure spec; rows 72 and 89b stopped on three product questions (job operation identity and scope, machine surf
```

Merge commit: `git log --merges -1` of this branch is the merge of `origin/dev` (0340fc3a09, contains the stated eedea50da1).

Note on `origin/dev`: the local ref was stale (303ffe12e9, which the branch already contained); `git fetch origin dev` (read-only) moved it to 0340fc3a09 before merging.

## (b) Conflicts and resolutions

- Cherry-picks of the 7 practice and 2 residuals commits: none conflicted.
- `git merge origin/dev`: no conflicted file. Generated files (`backend/openapi.json`, `packages/dart-sdk/**`, `packages/shared/src/api/generated/**`, the corpus/reachable/wire inventories) merged by git without conflict, so dev's side stands where this line did not touch them; this line changes none of them (wire shapes unchanged by the integration itself).
- `backend/operation-catalogue.json`: `node scripts/generate-operation-catalogue.mjs` rewrote it and `git status` stayed clean, i.e. the merged file is already what the generator produces (count=3302).
- `scripts/ci-local-gates.sh`, `PLATFORM_INVARIANTS_SPEC.md`: no conflict. Clause ids: this line adds no `### INV-` heading against origin/dev (the step-4 grep printed nothing), so no id collision.
- Migrations: this line adds none against origin/dev (`git diff --name-status --diff-filter=A origin/dev...HEAD -- supabase/migrations` is empty), so no rename and the four migration checks do not apply.
- Reading taken (clarification d): the task says "dev is eedea50da1" while the local origin/dev was older; the reading that changes nothing is to fetch dev and merge it, which includes eedea50da1.

## (c) The guard order as it stands on the request path

All paths are under `backend/src/`. Global guards run in the order of `app.module.ts:420-488` (the `APP_GUARD` providers); route-level guards run after them; the fence interceptor runs after all guards. Read from the code in this tree; nothing here was changed by the integration.

Global order (app.module.ts): ReleasePreGateThrottlerGuard :420, ReleaseAdmissionGuard :421, ReleaseOperationGuard :424, WorkflowTransitionGuard :427, AmbiguousCredentialGuard :432, BffIntakeGate :437 (registered only while BFF_WEB_SESSION_ENABLED), CredentialChannelGuard (auth/web-credentials) :443, SurfaceCredentialChannelGuard (common/guards) :448, PurposeElevationGuard :450, AppThrottlerGuard :454, LoginBudgetGuard :458, AuthorityFieldGuard :462, SubscriptionGuard :465, MustChangePasswordGuard :470, MfaPolicyGuard :477, AuthorityGenerationGuard :484, LifecycleBoundaryGuard :488.

The steps that decide the pre-principal answer:

1. `common/guards/release-pregate-throttler.guard.ts:45` per-IP budget; storage failure is the registered 503 (:69), over budget `ThrottlerException` (:72).
2. `common/guards/release-admission.guard.ts:76`: disabled-operation 404 (:86); non-restricted runtime passes (:94); probe passes (:101); else `admitter.admitRestricted` (:119) = `release-authority/release-authority-gate.service.ts:63` -> `release-authority/release-authority-decision.helper.ts:39`: boot policy (:54-56), deployment identity (:57), `NOT_CATALOGUED` (:59), store snapshot (:64), ingress `NOT_ENABLED` unless a trusted ENABLED or STAGED, in-window manifest lists the operation (:74-84). Every refusal is `releaseAuthorityUnavailable()` (`release-authority-gate.service.ts:175-180`).
3. `common/guards/release-operation.guard.ts:60` (emergency disable, legacy sync, compiled-typed entry).
4. `auth/bff-intake.gate.ts:68` AmbiguousCredentialGuard -> `assertUnambiguousCredentials` throws 403 for cookie plus Bearer (:43).
5. `auth/bff-intake.gate.ts:96` BffIntakeGate: ambiguous check again (:98); no handle -> `principal.canActivate` (:109-110, `auth/bff-request-intake.guard.ts:36` returns true without a cookie); login mode: `refuseBearerAlone` (:118) then cookie-shape check and Origin/Fetch-Metadata/CSRF `assertAnonymousUnsafe` (:120-121); refresh/logout: `refuseBearerAlone` (:124), missing handle 401 (:126), `assertRequest` (:128).
6. `auth/web-credentials/credential-channel.guard.ts:61` stage-two channel admission, refusal `preprincipalUnavailable` (:84).
7. `common/guards/credential-channel.guard.ts:78` surface channel guard; refusal at :127-147.
8. `common/session-custody/login-budget.guard.ts:55` per-identifier and global budgets (503 variants map to the registered body).
9. Route-level: `auth/bff-web-session.controller.ts:85` PasswordLoginBudgetGuard (login); `auth-ceremonies/ceremony-release.guard.ts:32` CeremonyReleaseGuard on ceremony controllers.
10. Interceptor `release-authority/release-authority-fence.interceptor.ts:53` -> `release-authority-gate.service.ts:84` `completeAdmission` (exact scope, cohort, `NOT_ENABLED` at decision helper :114-122), then the handler: login `bff-web-session.controller.ts:76`, refresh :110, logout :126.

The four requested cases:

A. Ceremony route, no credential: steps 1, 2, 3 (a ceremony operation is not one of the three PRE_PRINCIPAL ids, so it is admitted only if a manifest lists it; otherwise `NOT_CATALOGUED`/`NOT_ENABLED` 503 at decision helper :59/:84), 4 (passes), 5 (no handle, passes), 6, 7, 8, then step 9 `CeremonyReleaseGuard` (:32), then 10.
   Pinned by: `release-authority/adr007-preprincipal-closed-list.http.spec.ts` (:169, ADMITTED :202 / REFUSED :211), `release-catalogue/adr007-unregistered-route.indistinguishable.spec.ts` (:146, :201), `release-authority/adr007-preprincipal-route-table-census.spec.ts`.
B. Bearer only, no cookie: step 2 decides first (a stage-one refusal is the same registered 503); when admitted, step 5 `refuseBearerAlone` (bff-intake.gate.ts:118 login, :124 refresh/logout) answers the registered 503 before Origin, Fetch-Metadata or CSRF; with BFF off the stage-two guard (step 6, :84) gives the same 503. Cookie plus Bearer stays the 403 of step 4.
   Pinned by: `auth/adr007-bearer-alone-503.spec.ts` (:61 Bearer alone, :83 cookie plus Bearer is ambiguous first, :100 cookie requests keep intake checks), `common/guards/credential-channel.refusal.http.spec.ts` (:187, :208 identical for admitted, disabled and uncatalogued, :225 keeps 403).
C. Cookie request while the baseline is not ENABLED: refused at step 2 (decision helper :84 `NOT_ENABLED`, or :59/:57 earlier) with the registered 503, before step 4, 5 or any cookie, Origin or CSRF check, so nothing of the cookie is read.
   Pinned by: `release-authority/adr007-preprincipal-closed-list.http.spec.ts` (:169-211) and `release-authority/adr007-preprincipal-order.spec.ts` (:237, a cohort goes STAGED only while its baseline is ENABLED). Caveat: ingress admits an ENABLED or STAGED in-window manifest (decision helper :78), so "not ENABLED" means no such manifest lists the operation.
D. Cookie request while ENABLED: steps 1-3 admit, step 4 passes, step 5 runs the intake checks (login :118-121; refresh/logout :124-128), steps 6-9, then step 10 resolves the exact manifest and the handler runs.
   Pinned by: `auth/bff-web-session.http.spec.ts` (:482 login, :582 refresh, :626 logout, :754 cookie plus Bearer, :791 cookie without browser proof), `auth/adr007-lost-refresh-cookie.spec.ts` (:166), `auth/adr007-budget-503.spec.ts` (:161).

## (d) Known versus unknown account, tenant existing versus not (pre-principal path)

- Sign-in, unknown address versus wrong password: both are `denied()` = 401 `Authentication failed` (`auth/bff-session-lifecycle.helper.ts:135` unknown, :144 and :123 mismatch/provider reject, `bff-provider-exchange.helper.ts:148`), the clock starts before the lookup and both pad to one floor (`padToLoginFloor`, :117). Pinned by `auth/bff-web-session.http.spec.ts:1326` ('login unknown account' walked through `assertPreprincipal` beside wrong password) and `auth/bff-session-lifecycle.timing.spec.ts:84` and :102 (unknown, ambiguous and outage refusals padded to the same floor as a wrong password).
- Every 503 of the three routes is the one registered body; the cause is only a log token. Pinned by `auth/adr007-preprincipal-503-single-body.spec.ts` (:27, :45), `auth/adr007-preprincipal-503-log-tokens.spec.ts` (:20, :59), `auth/adr007-budget-503.spec.ts`, `common/guards/credential-channel.refusal.http.spec.ts`.
- Tenant existing versus not: before authentication the gate takes no tenant at all (decision helper :74-92 returns before the actor scope and cohort are read at :93-101; `cohortFor` :134 runs only after the principal exists). Sign-in and refresh answer only the subject reference and CSRF token. Pinned by `auth/bff-web-session.http.spec.ts` (walk at :1302, refresh 'tenant link gone' at :1431, 'the tenant link removed from the profile' / 'the tenant gone' at :1512 and :1521) and `auth/adr007-preprincipal-openapi-schema.spec.ts`.
- Refresh whose tenant link is gone: ends the session and clears the cookie (lifecycle :222-228); it is a 401 for a cookie holder and cannot be reached without a live session handle. Same specs as above.
- Cookie versus Bearer alone: differ by design (403 ambiguous versus 503), but both reveal only what the caller sent, not anything about an account; pinned as in (c) B.
- Not found by me: a test that varies "tenant exists" for an unauthenticated sign-in request. The code path has no tenant read before authentication, but no spec names that variable; that is stated as an observation, not a proof.

## (e) Not proven on real PostgreSQL (for the CTO's race battery)

Everything above ran against in-process doubles and PGlite or mocks; none ran on real PostgreSQL / Supabase.

- The durable fence and generation reads (`store.snapshot`, `store.generation`, FENCE_ADVANCED in decision helper :103) under concurrent control-plane writers: `release-authority/adr007-control-plane-race.integration.spec.ts` and `adr007-cross-instance-fence.spec.ts` are not a real two-connection race.
- Cohort STAGED-only-while-baseline-ENABLED (`adr007-preprincipal-order.spec.ts`) when baseline and cohort transitions commit concurrently.
- The `beginLogin` / `claimRefresh` / `finishRefresh` session store: concurrent duplicate refresh winner (`bff-web-session.http.spec.ts:611`) and lost-acknowledgement refresh (`adr007-lost-refresh-cookie.spec.ts`) use a fake store; real transaction isolation and the lost-commit case are unproven.
- The login budget on `PostgresThrottlerStorage` under real contention and its storage-down 503 (`adr007-budget-503.spec.ts` uses a stub).
- The timing floor (`padToLoginFloor`) is proven with an injected clock, not on a loaded real database.
- The practice path (`practice-path-to-enabled.repo-contract.test.ts`) runs on PGlite.

## Checks run on this tree

- `cd backend && NODE_OPTIONS=--max-old-space-size=6656 npm run build`: ended with the two PASS lines (artifact complete, operation catalogue matches; count=3302).
- `npx jest src/release-authority src/auth src/common/guards src/common/session-custody --maxWorkers=2`: 445 of 447 suites passed. The two failures were 5 s / 60 s test timeouts on a host at load average 60+ (`release-authority/practice-evidence-flow.spec.ts`, `auth/role-grants/role-grants-candidates.spec.ts`; the latter took 384 s). Re-run alone, practice-evidence-flow passed; role-grants-candidates failed again at 60 s and then passed with `--testTimeout=400000 --maxWorkers=1` (20 passed). No file in `auth/role-grants` is changed by this line. Cause named as load, not proven beyond that re-run.
- `npx jest -c jest.repo-contract.config.js --silent`: 65 suites, 246 tests passed.
- `node --test scripts/operation-catalogue.test.mjs`: pass 23, fail 0. `check-spec-traceability.mjs`: PASS. `check-release-catalogue.mjs`: failures=0.
- `npx tsc --noEmit -p tsconfig.build.json`: 0 `error TS`. eslint `--max-warnings=0` on the changed backend `.ts` files: clean. Prettier on changed backend files: one file (`release-authority-pglite.server.mjs`, from the practice line) was unformatted; reformatted (trailing comma and line wrap only, no code change) in its own commit. The `.mjs` is outside the backend lint glob (`{src,apps,libs,test}/**/*.ts`).
- Casts and suppressions added against origin/dev in `backend/src apps/portal/src packages`: 0 for `as unknown as` / `as any`; 0 for `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, `.skip(`, `.only(`.
- Vacuous-test ratchet: PASS. gitleaks `origin/dev..HEAD`: no leaks found.
- Semgrep invariants ratchet: NOT a clean run. It refused with "Semgrep reported new or changed scan errors": 27 files hit `Timeout` under load (portal, backend, supabase files, some of them not touched by this line). No finding was reported; the ratchet could not complete a comparison. Needs re-running on an idle host.
- Portal and Flutter: not changed by the integration; portal vitest and flutter analyze were not run.
