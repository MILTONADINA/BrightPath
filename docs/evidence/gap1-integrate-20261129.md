# P2 gap 1 integration: parts A to E on the dev tip (2026-11-29)

Branch `feature/p2-gap1-preprincipal-code-20261129`, from dev tip `303ffe12e9`. Not pushed. Nothing signed;
ADR-007, its status and every receipt are untouched. Release-authority code: CTO line review, then an
independent verifier.

## What came in

1. Parts B, C, D, E (`/Users/milto/Projects/BrightPath-runtime/work/w-gap1-e-c2-1128`, ref `pkg/bcde`): `git merge --no-ff`,
   merge commit `b374e7bd1c`. 20 non-merge commits were new against `origin/dev`. **No merge conflict.**
   No generated file differs from dev after the merge (`backend/openapi.json`, `backend/operation-catalogue.json`,
   `packages/dart-sdk/**`, `scripts/masterpiece/corpus-contract.json`, `reachable_files.json`), and
   `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` is byte-equal to dev (dev's INV-VERIFY-091 sentence kept).
2. Part A (`/Users/milto/Projects/BrightPath-runtime/work/w-p2-gap1-a-response-subject-reference-1128`), cherry-picked in order:
   `d32952e0d6` -> `d4ed8be8e3`, `4e157d298e` -> `ba84207ba2`, `7b00c73679` -> `85e1f19542`,
   `20601e093f` -> `e72bc20a39`.
3. The acceptance id. It is defined by the profile amendment set in `/Users/milto/Projects/BrightPath-runtime/work/w-r2-answer-sheet-1128`:
   `backend/src/release-catalogue/release-catalogue.entries.ts` there declares
   `PRE_PRINCIPAL_RESPONSE_ACCEPTANCE = 'BP-RELEASE-PRE-PRINCIPAL-RESPONSE-AC-001'` (line 36) and puts it on
   `auth.bff.web_session_login`, `_refresh` and `_logout` (lines 483, 540, 570); the owning register row is
   `BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001`. Part E's constants in
   `backend/src/release-authority/pre-principal-response-evidence.helper.ts:14-16` are already those two strings, so
   **no change was needed**. The amendment's documents and register changes were not brought in (they merge separately).
   Until they merge, this tree's catalogue entries do not carry the acceptance id; part E's constant is the only holder.

## Conflicts and their resolution (cherry-pick of part A, first commit only)

- `deploy/selfhost/README.md`: both sides edited the "gen-staging-bff-env.sh writes ..." paragraph. Dev's side
  (adds `BFF_RECOVERY_LINK_SECONDS` and the `ceremony-settings.test.mjs` sentence) is newer; part A's side added the
  `BFF_SUBJECT_REFERENCE_KEY` text after an older copy of the same list. Resolution: dev's paragraph unchanged, then
  part A's `BFF_SUBJECT_REFERENCE_KEY` sentences appended. Part A's older copy of the lifetimes list was dropped.
- `deploy/selfhost/tests/synthetic-seed.test.mjs`: dev added two tests after
  `gen-staging-bff-env.sh turns the ...` (ceremony-reader names, staging overlay reset); part A added two
  (subject-reference names, env_file-only). Independent tests. Resolution: all four kept, dev's first, with the closing
  `});` of dev's last test restored between them. `node --test deploy/selfhost/tests/*.test.mjs` runs all of them.

## Items 4a to 4f

4a One 503. `backend/src/auth/web-credentials/credential-channel.guard.ts` now throws `releaseAuthorityUnavailable()`
(the same function the gate uses) instead of a `DomainException` with another message. Test first: the new
`credential-channel.refusal-body.spec.ts` failed 3 of 4 (body differed; status and logout had no 503) before the change.
503 added to `status` and `logout` in `BffWebSessionController` (`refresh` and `login` already had it). Headers: Nest
adds none to either; the HTTP filter path is the same exception class, so the bytes agree.
Changed assertions: `fr-004-credential-channel.spec.ts`, `feature-35-fr-010-credential-channel.spec.ts`,
`us-42-2-bearer-enabled-op-503.spec.ts` asserted `DomainException` and `.code === RELEASE_AUTHORITY_UNAVAILABLE`.
They now assert `ServiceUnavailableException`, status 503 and `getResponse()` equal to
`releaseAuthorityUnavailable().getResponse()`, which includes the same code and more (message). Not weaker.
Commit `6b65272dee`.

4b Portal test cast. `us-05-4-sign-in-challenge.test.tsx` had two `as unknown as` (one from part A, one older);
a typed `typedFetch` double (url, init) removes both. 15 tests still pass. Commit `6368e72a1b`.

4c Staging proofs. `bff-login.test.mjs` asserts the sign-in answer has `subjectReference`, has no `principal`, and
compares it with the status read's `principal.subjectReference`; `bff-recovery.test.mjs` the same. Only `node --check`
was run (the proofs need the stack; docker was not used). Commit `d4d999a013`.

4d Key name. `BFF_SUBJECT_REFERENCE_KEY` added (comment line, no value) to `backend/.env.example` and
`backend/.env.production.example`; new `bff-subject-reference-env-template.spec.ts` reads the name from the reader's
`BFF_SUBJECT_REFERENCE_ENV` (failed 2/2 before). Other places: `gen-staging-bff-env.sh` and the staging compose file
already had it (part A). `deploy/selfhost/.env.example` and its backend mirror fixture are unchanged on purpose: the
base stack does not enable the BFF and does not read the key (README says so), and the mirror-equality test passes.
Commit `592061cdcf`.

4e Status read without the key. ADR section 7 (ADR-007 lines for the signed text):
"The subject reference is derived with a server-held key. If the key is absent, sign-in and refresh are refused; a key is never generated at boot."
and "The session status read (`auth.bff.web_session_status`) is not one of the three: it runs at stage two, and no operation id is added for it."
The text names refusal for sign-in and refresh only. It says nothing about the status read when the key is absent, and
nothing about a subject reference in the status body (that is part A's design so the portal can compare across tabs).
Per the task rule for silence: **the refusal is kept** (status answers the generic 503 without the key; deny by default).
No code change, no commit. **Open question for the owner/CTO:** may the status read answer without `subjectReference`
when the key is missing (the portal's parser rejects such a body today, so this needs a portal change as well)?

4f Positive evidence from the real artifact. The producer drove a runtime shape part A had removed
(`runtime.subjectReferenceKey`) and expected an `outcome` field the real answer does not carry; on the real build it
failed with `Cannot read properties of undefined (reading 'assertConfigured')`. Changes
(`scripts/pre-principal-response-proof.mjs`, `scripts/pre-principal-response-fixture.mjs`, the test file):
the producer takes the artifact's own `BffSubjectReference` (from `auth/bff-subject-reference.helper.js`) keyed by a
TEST-only 32-byte key; the expected reference is still computed independently with `createHmac`; the answer allowlist
is exactly `csrfToken, subjectReference`; the missing-key refusal is a 503 with a body of only
`statusCode, error, message` and no subject. Real built artifact (`cd backend && npm run build`, then the producer over
`backend/dist` with a body whose backend member digest is the tree digest) produced valid evidence
(`kind brightpath.pre-principal-response-proof.v1`, four observations). Negative: a baseline bound to an artifact built
from a tree without part A's response change was NOT rebuilt (the old tree build is impractical here: a full second
build of 1.5 minutes plus a worktree); a fixture artifact in the old shape (answer carries the raw account id) is
refused with `PRE_PRINCIPAL_RESPONSE_RULE:login`, a fixture that derives a reference with a boot-generated key when none
is configured is refused with `MISSING_SUBJECT_KEY_NOT_REFUSED:login`, and another artifact's digest is refused with
`ARTIFACT_BACKEND_DIGEST_MISMATCH` (existing test). The admission-side refusal of evidence for another artifact is
part E's `adr007-*` response-evidence specs (they pass in the jest run below).
Changed assertions inherited from part E: the answer key set no longer includes `outcome`; the refusal check no longer
requires a string `code` in the body (the registered typed unavailable of part A has none). Both follow the real
runtime, and the check still forbids any other key and any subject in the refusal.
Commit `9d784f5826`.

## Item 5 (no fourth pre-principal operation)

The census spec `adr007-preprincipal-ids-census.spec.ts` passes. New
`adr007-preprincipal-closed-list.http.spec.ts` drives the real `ReleaseAdmissionGuard`, `ReleaseAuthorityGate`, fence
interceptor and the execution registry built from the real typed catalogue, with a signed TEST baseline that enables
exactly the three: anonymous sign-in, refresh and logout reach their handlers; anonymous version check, contact, the
OAuth callback and the status read answer the registered 503 (reason NOT_ENABLED) and no handler runs.
`selectionBaseline` in `testing/receipted-selection.fixtures.ts` gained an optional overrides parameter.
Commit `84b9882652`.

## Item 6 (operation catalogue)

`node scripts/generate-operation-catalogue.mjs --check` reported the catalogue current
(`sha256:a0b81da5... count=3296`); the generator rewrote the same bytes, so there is no catalogue commit. The
operation catalogue records routes and declared guards, none of which changed. `backend/openapi.json` and the Dart SDK
were NOT regenerated (the CTO's preparation does it).

Operations whose wire shape changed (for the contract regeneration):
- `POST /api/v1/auth/web-session/login`: 200 body `BffPreprincipalAnswerDto {subjectReference, csrfToken}` (was the
  principal plus csrf); 503 already documented.
- `POST /api/v1/auth/web-session/refresh`: same new 200 body; refresh now ends the session when the tenant link is gone;
  503 documented.
- `POST /api/v1/auth/web-session/provider/callback`: 200 body type `BffPreprincipalAnswerDto` (was `BffSessionStatusDto`).
- `GET /api/v1/auth/web-session/status`: `principal` gains `subjectReference` (pattern `^[A-Za-z0-9_-]{43}$`);
  503 newly documented.
- `POST /api/v1/auth/web-session/logout`: 503 newly documented.
- Every operation that is BFF_SESSION-only: a Bearer with no cookie now answers the registered 503
  (previously 403 or a second 503 body); the HTTP-visible body is the registered one.

## Step 7 results

Each ran in this session; the final report quotes the result lines. The OpenAPI projected-response spec was not red.
A real-PostgreSQL race battery was NOT run. Cases that need it (named from the parts' own descriptions, not run): part D's race battery
(commit `ac9279224b`, concurrent STAGED/ENABLED transitions against a real PUBLICATION baseline), refresh rotation racing
a tenant-link removal (session ended exactly once), and two concurrent baseline ENABLED edges with evidence revalidation
under the fence.

## What is left

- 4e question above (status read without the key).
- The acceptance id is on part E's constant only; the three catalogue entries here still carry the older acceptance
  list until the profile amendment set merges.
- Real-artifact negative with a rebuilt old tree; the real-PostgreSQL race battery; the staging proofs against a live
  stack (never run here).
- `backend/openapi.json`, the Dart SDK and the corpus/reachability manifests: regenerate after merge.
