# Independent verification: ADR-007 pre-principal code, parts A to E (2026-11-29)

Verdict: **ACCEPT_WITH_CHANGES**. Nothing signed, no ADR or receipt touched; ADR-007 sha256 starts `004d69fb2fc0`.
Normative text: ADR-007 section 7, "This ADR admits exactly three operations as `PRE_PRINCIPAL`" (line ~750) to
"Revoke in this class is logout" (line ~790).

## Claims

1 CONFIRMED (with one caveat). ADR: "No other operation is `PRE_PRINCIPAL` until an amendment of this ADR names its id".
  Code: `backend/src/common/release-pre-principal-ids.ts` (the leaf), gate `release-authority-gate.service.ts:admitRestricted`.
  Test (new): `release-authority/adr007-preprincipal-route-table-census.spec.ts`. It drives the real gate in production
  mode over every `backend-http` row of the generated route table `backend/operation-catalogue.json` (3212), with a signed
  baseline listing the three. Admitted: exactly the three literal ids (written out in the spec, not read from code); every
  other row, including version check, contact, OAuth callback, recovery, setup, invitation, MFA and health, answers the one
  registered 503. Caveat: `GET /health` (liveness) carries `@ReleaseAuthorityProbe` and bypasses the gate by ADR D-CP-6 (it
  is not `PRE_PRINCIPAL`); `/health/detailed` is probe-marked too but is build-absent in production
  (`adr007-unregistered-route.indistinguishable.spec.ts`, 33 passed), not gate-refused.
2 CONFIRMED. Test: `bff-web-session.http.spec.ts` walks 15 answers and refusals (success, 401, 400, 403, 429, 503) and finds
  only the envelope keys, the subject reference and CSRF token; new `auth/adr007-preprincipal-openapi-schema.spec.ts`
  builds the OpenAPI document from the real controller: login and refresh 200 are exactly `csrfToken, subjectReference`,
  logout has no body, no refusal declares a body. NOT proved: the committed `backend/openapi.json` has 0 occurrences of
  `BffPreprincipalAnswerDto` (stale; the integrator said it was not regenerated).
3 CONFIRMED. `bff-subject-reference.helper.ts` (no Logger, no randomBytes), `bff-web-session.response.ts:signIn/rotateSession`
  call `assertConfigured()` first. Tests: `bff-subject-reference.helper.spec.ts` (missing, empty, 31 bytes, padded, non-base64url
  refused; same account same reference, two accounts differ; runtime never generates or borrows a key), the http spec
  (missing key: no cookie, no provider call, no session row) and "no log line carries the subject reference".
4 CONFIRMED in code, one test gap closed. Baseline ENABLED check: `release-authority-transition.helper.ts:requiresEnabledBaseline`
  (+ `baselineOrderRefusal`); proof gate at ENABLED: `release-authority-store-transition.helper.ts:108-118` and
  `pre-principal-response-evidence.helper.ts`. Tests: `adr007-preprincipal-order.spec.ts`, `adr007-preprincipal-ac012-receipt.spec.ts`,
  `scripts/pre-principal-response-proof.test.mjs` (6 pass: old shape, missing key, another backend digest refused).
  GAP: with the `proof.artifact_manifest_digest !== body.artifact_manifest_digest` comparison removed, every existing test
  stayed green (the case `other-artifact` edits the proof without recomputing its evidence digest, so that check refuses
  first). New `adr007-preprincipal-evidence-digest-binding.spec.ts` uses a self-consistent proof for another artifact; it fails
  without the comparison (mutation 6). One baseline per target: enforced by "exactly one" reads (ambiguity refuses); a
  concurrent double-ENABLED needs the real-PostgreSQL battery.
5 CONFIRMED in code. `release-authority-widening.helper.ts:authorizeTransition` + `owner-receipt.helper.ts:requiresOwnerReceipt`
  (`to === 'ENABLED'`): every ENABLED edge needs the root-class WIDEN receipt; admission writes only `DISABLED`
  (`release-authority-admission.service.ts:149`). The practice generator writes no ENABLED row; test
  `adr007-unregistered-route.practice.repo-contract.test.ts` "generated practice target without an owner receipt" (503). Not
  re-run here: that repo-contract test needs the generator subprocess; `adr007-preprincipal-ac012-receipt.spec.ts` (every
  target in `TARGETS`) passed.
6 **REFUTED.** Registered refusal: `common/guards/release-admission.guard.ts:170` body
  `{statusCode,error,code:'RELEASE_AUTHORITY_UNAVAILABLE',message:'This BrightPath release is not authorized...'}`. A missing
  subject-reference key answers `bff-subject-reference.helper.ts:subjectReferenceUnavailable()` =
  `{message:'Authentication is unavailable',error:'Service Unavailable',statusCode:503}`; the provider-down and
  identity-lookup 503s in `bff-session-lifecycle.helper.ts` have the same second body. A caller can tell "key missing / provider
  down" from "authority unavailable" and from "channel refused". Test (new, red): `auth/adr007-preprincipal-503-single-body.spec.ts`.
  The ADR text only requires the registered 503 for a Bearer-alone request and an unadmitted operation (lines ~796, ~1042); it
  says "typed unavailable" for the key case, so this is a defect against the integrator's claim and the no-oracle rule, and an
  owner/CTO call whether the key-missing body must change. The integrator's own note 4f describes this second body.
7 CONFIRMED by existing tests, race cases not run (docker forbidden). Code: `release-authority-widening.helper.ts:classifyCohortAuthority`
  (a principal absent before with grants after is WIDENING), `release-authority-cohort-authority.helper.ts:authorityOf`. Tests:
  `adr007-cohort-change.spec.ts` (tenant addition needs root; operation-reducing staged replacement is a proper subset; removal is
  a root act). Needs the real-PostgreSQL battery (not run): `adr007-control-plane-race.integration.spec.ts` cases at lines 288, 310,
  340, 407, 438, 602, 653, 737, plus two concurrent baseline ENABLED edges with evidence revalidation, a cohort revision racing a
  staged replacement that removes an operation, and refresh rotation racing tenant-link removal.
8 No weaker assertion without an ADR line. All 49 removed lines were read. Replacements: DomainException/code checks became
  `HttpException` 503 plus `getResponse()` equal to the registered body (stronger); `principal` equality in portal and backend
  tests became the same with `subjectReference` (equal); `credential_channel_not_admitted` log token became `bearer_on_portal_only`
  (rename, the no-token-leak assertion is kept); `toHaveBeenCalledTimes(1)` became 2 in `bff-session-recovery.test.ts` (the sign-in
  now makes its answer call plus the status read, commented); the practice test flip `toBe(policy)` to `not.toBe(policy)` is backed by a
  new test that boots the generated policy and expects the 503 (ADR T3/T5). Behaviour change to flag:
  `release-auth-ac-006-007.gate.spec.ts` "everyone else gets the baseline" TENANT read 200 became denied (ADR section 7: "No `TENANT` or
  `SCHOOL` operation is selected or enabled in stage one"; T1: baseline is PUBLICATION).
9 Six mutations each fail at least one test (below); all restored (`git status` clean of tracked changes).
10 CONFIRMED. No baseline, ratchet, floor, threshold or semgrep file is in the diff; no added `as any`, `as unknown as`, suppression or
  `.skip`/`.only`; `bff-web-session.controller.ts` is 149 lines, largest changed service 198 (`release-authority-control.service.ts`);
  `tsc --noEmit -p tsconfig.build.json | grep -c "error TS"` prints 0.

## Mutations (claim 9)

M1 census check (`release-operation-authentication-class.helper.ts`): `Tests: 1 failed, 15 passed, 16 total`.
M2 fourth route (`release-pre-principal-ids.ts`): census specs `Tests: 2 failed, 13 passed, 15 total` and, against the literal three,
   route-table census `Tests: 1 failed, 9 passed, 10 total`. (My first version derived the expected set from the leaf and survived this
   mutation; fixed.)
M3 key-missing refusal (`bff-subject-reference.helper.ts:assertConfigured`): `Tests: 6 failed, 47 passed, 53 total`.
M4 raw account id (`bff-web-session.response.ts`): `Tests: 4 failed, 39 passed, 43 total`.
M5 baseline check (`requiresEnabledBaseline` returns false): 11 failures in `adr007-preprincipal-order.spec.ts`.
M6 another digest accepted (`pre-principal-response-evidence.helper.ts`): existing specs `Tests: 112 passed, 112 total` (survived);
   with the new spec `Tests: 1 failed, 1 passed, 2 total`.

## Changes required (ACCEPT_WITH_CHANGES)

1. Claim 6: make every 503 reachable from the three paths the one registered body (or record an owner decision that the key-missing
   and provider-unavailable body may differ and amend the claim). Turn `adr007-preprincipal-503-single-body.spec.ts` green.
2. Regenerate `backend/openapi.json`, the Dart SDK and the corpus manifests (the committed openapi has no `BffPreprincipalAnswerDto`).
3. The open question 4e (status read without the key) stays an owner/CTO decision.
4. Race cases in claim 7 still need the real-PostgreSQL battery before any claim of no window.

## Commits added (tests only)

`b4bdfd46b8` route-table census, `bc84b4307e` OpenAPI schema, `7b933b5bc1` digest binding, `be54a97521` red 503 finding.
