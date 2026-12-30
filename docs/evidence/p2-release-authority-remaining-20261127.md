# Release authority (roadmap P2, item 11): what is left before production mode serves locally, and what the owner still signs (2026-11-27)

Read-only measurement. One new document; no code, receipt, ADR, catalogue or
release-authority file changed. Nothing was signed and no key was generated.
Clone: `feature/p2-release-authority-remaining-20261127d` at dev tip
`ece696d166`. Every statement cites `path:line` or a command run in this job
(section 5).

The roadmap item reads "ADR-007 accepted + signed release profile so
production mode does not answer 503 (LB-09/LB-10)", at 72%. No tracked file
holds that roadmap line or that percentage (`grep -rln "72%" docs/ *.md`
matched only `BLUEPRINT.md:5679`, an unrelated TVET example), so this
document takes both from the task.

Three things are easy to blur, so each gets its own section:

1. what an agent can prove on this laptop, in Docker, with a throwaway key;
2. the owner's next signature (PROFILE-R2 and the R1 amendment);
3. what needs real production and so waits for launch.

---

## Section 1: what can be proven on this machine, with a throwaway key

### 1.0 The question, answered first

Can a release-restricted backend (production mode) boot locally **under the
staging boot policy** with a profile signed by a disposable key? **No, and it
must stay no.** The design refuses that combination:

- ADR-007 §2a: "a release-restricted runtime that is offered a staging boot
  policy refuses to become ready" (`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:431-432`,
  again at `:444-446`, and as acceptance criterion AC-013 at `:1012-1018`).
- Code: `resolveStagingReleaseAdmission` throws "Staging release authority
  refused in restricted runtime" when any of the four `RELEASE_*` staging
  variables is set (`backend/src/release-authority/staging-boot-policy.loader.ts:97-110`).
  The production loader does the same before reading anything
  (`backend/src/release-authority/production-boot-policy.loader.ts:151-156`).
- "Restricted" means `NODE_ENV` is not exactly development/test, or `VERCEL=1`,
  or `VERCEL_ENV` is set (`backend/src/common/guards/release-admission.guard.ts:181-195`).
- Tests that pass on this clone (section 5, run C2):
  `INV-AUTHZ-045 restricted runtime refuses every configured file/hash variable`
  (five environments) and
  `restricted runtime rejects even empty staging variable RELEASE_BOOT_POLICY_FILE`
  (and the other three).

What **can** work is different. The production-format boot path accepts a
disposable root and owner key, and in that mode it serves admitted operations
and refuses everything else. TRUST-R2 item 4 allows disposable staging test
keys: they are generated for staging only, trusted by no production or pilot
boot policy, never registered as release-authority signing material, and
destroyed on teardown (`docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md:39-46`).
The P2 serve test already does exactly this, in process, with in-memory
Ed25519 keys (`backend/src/release-authority/release-auth-p2-serve.e2e.spec.ts:1-37`,
`:160-240`; target key `self-hosted:test-instance-1:local-test` at `:146`).
It has never been done in a running container.

### 1.1 Step by step: state on dev today

Legend:

- **T** = implemented and tested (test named, passes in this job);
- **E** = implemented, but never run end to end (what is missing is stated);
- **N** = not implemented.

| # | Step | State | Evidence |
| --- | --- | --- | --- |
| 1 | Restricted-runtime classifier | T | `release-admission.guard.ts:181-195`. Staging-loader environment cases pass (run C2) |
| 2 | Staging policy refused in a restricted runtime | T | Loaders cited in 1.0. Tests: `INV-AUTHZ-045 restricted runtime refuses every configured file/hash variable: {"NODE_ENV":"production"}` and four more; `INV-AUTHZ-045 a restricted runtime offered only a release environment id refuses` |
| 3 | Build the release artifact with build-time absence (LB-06-F15) | T for the mechanism; **E/N for list A** | Mechanism: `release build passes when the artifact route and OpenAPI sets equal the allowlist`, `... fails on a registered route the allowlist does not admit`, `release:observe refuses to run without an allowlist file` (18/18, run C6). The allowlist exists only as the runtime variable `RELEASE_BUILD_ALLOWLIST_JSON` (`backend/src/release-catalogue/release-catalogue.module.ts:53`). Its id namespace is OPEN-1 (STILL_OPEN), and its source document is not named (OPEN-5) (`docs/audit/P2_OPEN_SOURCE_PASS_20261125.md:42,46`). No tracked file holds a list A allowlist. By exact `requirement_id`, **31 of the 55** list A ids have a typed catalogue entry; 24 have none (run C9). Without one an id cannot be named in the allowlist |
| 4 | Verify the pinned production-format boot policy | T | `verifyProductionBoot` (`production-boot-policy.loader.ts:145-206`). Tests: `R1 cleared: the installed boot policy verifies against its anchor and observation`; `tampered pin is refused before observing`; `tampered TCB observation fails verification`; `missing material retains the uninstalled source` |
| 5 | Verify the root-signed boot-installation receipt and record it durably (D-AC12-5) | T | `installProductionBoot` (`production-boot-policy.loader.ts:106-130`). Tests: `a fully verified receipt with the measured build identity installs the boot source`; `tampered body refuses BOOT_RECEIPT_SIGNATURE_INVALID`; `signature by another key id refuses BOOT_RECEIPT_SIGNER_UNAUTHORIZED`; `another target refuses BOOT_RECEIPT_WRONG_TARGET`. The P2 serve test uses a stand-in Prisma for the durable row (`release-auth-p2-serve.e2e.spec.ts:324-336`) |
| 6 | Admit the artifact manifest at boot | T | Tests: `R2 + R3 cleared: the root-signed receipt was recorded and the artifact manifest admitted`; `a manifest not signed by an ARTIFACT_SIGNER refuses BOOT_ARTIFACT_MANIFEST_SIGNATURE_INVALID`; `a manifest for another target refuses BOOT_ARTIFACT_MANIFEST_WRONG_TARGET` |
| 7 | Admit a **profile** manifest, and refuse an unsigned, tampered, expired or wrong-key one | T as a helper; **E over HTTP** | Helper tests: `refuses an no signature` (unsigned); `refuses a tampered body (signature no longer verifies)`; `refuses an expired window`; `refuses an unknown signer` and `refuses exactly one tampering: an attacker signature answering to a trusted key id` (wrong key); `refuses a wrong target`; `refuses a non-monotonic sequence and a wrong predecessor (anti-rollback)`. In production mode a profile is not a boot file. It enters the durable store only through `admit-profile` (ADR-007 `:111`). That route cannot run in a restricted runtime, because no typed entry binds `/release-authority/*` (count 0, run C10) and the installed `ControlAuthority` resolves no session. Test: `P5 absent: the control plane cannot admit or activate, so the STAGED row is a stand-in`. The control service is unit-tested (`adr007-control-plane.spec.ts` 26/26, controller spec 14/14, run C8) and blocked on OPEN-7 (STILL_OPEN, CTO) and OPEN-8 (STILL_OPEN, **owner**: which grant identifies the owner's operator session) (`P2_OPEN_SOURCE_PASS_20261125.md:48-49,224-252`) |
| 8 | Transition the profile to STAGED and set the cohort | **E** (only through a stand-in) | State machine `release-auth-ac-003.state-machine.spec.ts` 79/79 and selector 15/15 (run C8). In a running stack the STAGED row and the cohort row can come only from a stand-in store (`release-auth-p2-serve.e2e.spec.ts:264-317`) or a direct SQL seed of `release_authority_manifests` / `release_authority_cohort_assignments` (tables at `supabase/migrations/20261118140000_release_authority_control_plane.sql`). Either way it is a simulated owner act and must be labelled so |
| 9 | Serve an admitted list A operation; refuse everything else | T in process; **E in Docker** | Tests: `P2 serve: BP-GRADE-PUBLISH-001 returns 2xx for a cohort member under ADR-007 admission`; `the same call by a cohort NON-member gets the registered 503`; `the same call with the op absent from the STAGED profile gets the registered 503`; `end state, met: the non-enabled op returns the registered 503`; `end state, met: GET /health returns 200 in the restricted runtime`; `deny-only: an operation that is not a typed catalogue entry of this artifact is denied 404`. Stand-ins: authentication, domain services, Prisma and the store (`docs/audit/P2_SERVE_TEST_RESULT_20261125.md:40-53`) |
| 10 | Finance list A rows serve | **N, owner-blocked** | Row 42 `BP-FIN-VIEW-001` stops at the finance guard on `BP_GLOBAL_AC_005` PENDING. The finance guard denies on PENDING register cells, and no engineering change may pre-empt them (`release-auth-p2-serve.e2e.spec.ts:20-26`). Kept honest as `it.failing`: `NOT_PROVEN P2 serve: stops at the finance guard, BP-FIN-VIEW-001 BP_GLOBAL_AC_005 PENDING (FR-008)` |
| 11 | Bearer to a BFF-only operation is denied at stage two (A7(i)) | T in process | `fr-004-credential-channel.spec.ts:60` `denies a Bearer request to an enabled BFF_SESSION-only operation with the registered 503`; `BFF-only profile denies Bearer and caller supplied BFF labels` (run C7) |
| 12 | Run all of the above in Docker from tracked files | **N** | See 1.2 |

### 1.2 What `deploy/selfhost` offers today (tracked files only)

- **Base compose.** The backend runs with `NODE_ENV: production`
  (`deploy/selfhost/docker-compose.yml:250`). The image sets the same
  (`backend/Dockerfile.selfhost:41`) and copies a root-owned
  `operation-catalogue.json` (`:49-51`). No `BRIGHTPATH_PRODUCTION_BOOT_*`,
  `BRIGHTPATH_SELF_HOSTED_INSTANCE_ID`, `BRIGHTPATH_RELEASE_ENVIRONMENT` or
  `RELEASE_BUILD_ALLOWLIST_JSON` reaches the container: the count is 0 in both
  compose files and in `.env.example` (run C11). The boot therefore ends at
  `BOOT_POLICY_NOT_INSTALLED` (`production-boot-policy.loader.ts:159-160`), and
  every product route answers the registered 503
  (`release-admission.guard.ts:117-126,170-178`). This is the "production mode
  answers 503" of the roadmap item.
- **Staging overlay.** `docker-compose.staging.yml` switches the backend to
  `NODE_ENV: development` (`:61`) and loads the staging boot policy (`:72-75`).
  It turns on two development-only adapters that a restricted runtime refuses
  to boot with: `MAIL_SINK_ENABLED` (`:78-81`) and `INVITATION_CAPTURE_ENABLED`
  (`:94-96`). Its header says it serves product routes only because development
  mode is report-only (`:12-15`). The feature-39 guard is report-only outside the
  release artifact (`backend/src/common/guards/release-operation.guard.ts:37-39,94,114`).
- **Generator.** `staging/gen-staging-release-root.mjs` writes only the staging
  schema `bp.boot-policy.staging.v1` (`:185`). No tracked generator writes a
  production-format policy, a boot-installation receipt, an artifact manifest or
  a provenance file.
- **Preflight.** `production/release-authority-preflight.mjs` is a read-only
  diagnostic: "never a signer, deployer, activation or owner receipt" (`:2`).
  It always exits 1 (`:15-17`). Test:
  `read-only preflight exits denied without installed material` (run C5).
- **Release-local compose.** `docker-compose.release-local.yml` does not exist
  in this clone (`ls` says "No such file or directory"; run C11) and is not
  tracked. If another tree has an untracked copy, it counts for nothing here.

**Bottom line for 1.2:** the tracked files offer production mode that refuses
everything (base), and development mode that serves through a report-only gate
(staging). Nothing tracked offers production mode serving a signed profile.

### 1.3 What this kind of staging evidence does and does not satisfy

- **Does not satisfy AC-012, ever.**
  - "No staging policy, test key or local evidence satisfies
    RELEASE-AUTH-AC-012" (ADR-007 `:85-86`).
  - "A manifest in `ENABLED` state alone, or any staging run, is not evidence
    that this criterion holds" (`:1010-1011`).
  - BR-16 (`:1100`); TRUST-R2 items 2 and 4
    (`ADR007_TRUST_R2_RECEIPT.md:35-36,46`).
- **Does not prove the production verifier.** "a passing staging run is no
  evidence that production verification works" (ADR-007 `:439-442`). That
  sentence is about the *staging* verifier. A Docker run through the
  production-format loader with throwaway keys exercises the real verifier
  code, but its keys, target and receipt are still test evidence.
- **Does satisfy:**
  - AC-013, the environment-bound staging criterion (`:1012-1018`);
  - the rehearsal duties the ADR places on staging: the compromise game day
    "on staging with staging keys" (`:863-866`); the project-pause stop
    "rehearsed on staging before it is relied on" (`:875-878`); and the
    read-only fallback manifest "admitted and kept `DISABLED` at the staging
    rehearsal" (`:879-883`);
  - the first local measurement of the revocation SLO
    (`docs/product/owner-decisions/OWNER-RELEASE-001.md:46-53`). That value is
    re-measured on the real target before any activation.

### 1.4 Shortest work list to a recorded run

Goal: "production mode serves on the local stack with a throwaway-key profile,
and refuses correctly", recorded as a run.

1. **Throwaway production-format root generator.** Tracked, writes outside the
   git tree, and mirrors the P2 serve fixture
   (`release-auth-p2-serve.e2e.spec.ts:184-240`): a policy with disposable
   owner and root keys, the root-signed receipt, the signed artifact manifest
   over the shipped catalogue digest, and the provenance file, all read-only.
   It destroys the keys on teardown (TRUST-R2 item 4). Size: small. Lane:
   `deploy/selfhost/`.
2. **Release-local compose overlay.** Tracked. Sets `NODE_ENV=production`;
   leaves out every staging `RELEASE_*` variable and both development-only
   adapters; mounts the item-1 files read-only; passes the
   `BRIGHTPATH_PRODUCTION_*` inputs and a `RELEASE_BUILD_ALLOWLIST_JSON`.
   Small.
3. **Allowlist and typed entries.**
   - Settle OPEN-1/OPEN-5 (CTO).
   - Add typed entries for the list A rows the journeys reach. Run C9 lists 24
     ids with no entry by exact `requirement_id`. The BFF session
     login/status/refresh/logout entries exist, filed under
     `BP-RELEASE-TCB-001` (run C10). No typed entry binds invitation accept,
     recovery or setup.
   - Size: medium. It is the step with the most code.
4. **Profile and cohort row.**
   - Either P5: the OPEN-7 route map plus a `ControlAuthority` binding. This
     needs the **owner's** OPEN-8 answer.
   - Or, as a labelled stand-in, a direct SQL seed of one STAGED manifest row
     and one cohort assignment for the synthetic tenant/school. This is the
     shortest path, and it is a simulated owner act exactly as in the P2 serve
     test.
5. **Recorded run** under `docs/evidence/`, with these cases:
   - one positive list A read per lane;
   - the registered refusal for a non-enabled operation and for a
     non-cohort member;
   - four bad-input boots that must not install: unsigned, tampered, expired
     window and wrong-key profile or receipt;
   - `GET /health` 200;
   - the journey suites.

Finance rows will still stop on PENDING register cells (step 10 above). That is
owner work under PROFILE-R2, not part of this list.

**Journeys it would unblock.** Thirteen journeys fail only on their server half
because staging's gate only reports. Run 4 classes them "(c) staging release
gate" (`docs/evidence/staging-journeys-20261127-run4.md:215-218`):

- `BP-REPORT-CARD-ISSUE-001` (1);
- the conduct journeys `BP-BLUEPRINT-0734/0741/0735/0743/0743-FINDING` (7);
- `BP-TRANSPORT-ROUTE-001` ×2 and `BP-TRANSPORT-ASSIGN-001` ×2 (4);
- `BP-ICT-SUPPORT-TICKET-001` (1).

An enforcing runtime refuses analogous unlisted routes before any domain read
(`docs/evidence/release-enforce-answers-20261127.md:24-37`). The three payroll
NOT_PROVEN titles, which have a "report-only answer" (run 4 `:191-193,279`),
would get their enforcing answer in the same run. Caveat: those suites also
sign in and open admin screens, so they pass only if item 3 puts the session
and navigation reads they need into the allowlist.

---

## Section 2: the owner's signature (PROFILE-R1 and what follows it)

### 2.1 What is already signed

| Receipt | Commit | Signature | How it was made |
| --- | --- | --- | --- |
| TRUST-R2 (ADR-007 design acceptance) | `ad4df21bda`, PR #720, merged as `4f1219e3ca` on 2026-11-25T05:13:33Z (run C13) | `ssh-ed25519 SHA256:sYw5s4aqGAQ9TqFdgI6oCX8K8F978kICyJhTMHArGJQ`; GitHub `verified: true, reason: valid` (run C13) | "the CTO agent makes the signed commit ... The agent made the commit under that instruction; the owner did not type it" (`ADR007_TRUST_R2_RECEIPT.md:5-6`). It binds ADR-007 at `0bebb15a…` (`:15`). That digest is still the ADR's digest on dev (run C12) |
| PROFILE-R1 | `16d540a9ea` (merged in `740d2d3997`, PR #597) | Same key fingerprint; GitHub `verified: true` (run C13) | "made by the CTO agent on the owner's chat instruction ... ('Yes, sign for me')" (`docs/product/receipts/profile-r1/ACKNOWLEDGEMENT.md:3`) |
| PR #742 (the erratum) | not merged: `state CLOSED`, `mergedAt null` (run C13) | none | The erratum reached dev through `42b907a3bf`, which is unsigned and is an ancestor of HEAD (run C13). It is an "unsigned correction" (`ERRATA-2026-11-25.md:1`) |

`git log --show-signature -1 ad4df21bda` on this machine prints
`error: gpg.ssh.allowedSignersFile needs to be configured and exist for ssh signature verification`
and `No signature`: local git cannot verify the signature, but GitHub can.
`git config --get user.signingkey` returns nothing (exit 1). The machine's git
has no signing key configured, so no agent here can sign.

### 2.2 The next owner signature

The next signature is one owner-attended window. It lands three things
together:

- PROFILE-R2;
- the R1 amendment for rows 50, 51 and 55;
- gate [41] tightening and document-control tightening.

Sources: `ERRATA-2026-11-25.md:67,72-74` and
`docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1-DRAFT.md:154-161,175-184`.
The draft is unsigned and "approves nothing" (`:3-10`).

| Prerequisite | State today | Evidence |
| --- | --- | --- |
| **Amendment set** | **Partly done.** The R1-bound patch is applied, and the current profile digest is `356a3f2f…` (run C12). It equals the post-rebind digest in the R2 draft (`:25`) and differs from R1's expected result only by row 55 (`:35-39,43-61`). Still open: the row 50/51 learner-only wording, the F-15/F-16/F-19/F-20 profile fixes and the stale posture wording (`:154-162`); the PENDING-BOUND-EDITS items not applied (`:136-150`) | R2 draft sections 2, 5, 6 |
| **Digest recomputation and delta review (C-8)** | **Open.** The independent delta review found the profile, `PRODUCT_SPEC.md` and the register `VERDICT_AFFECTED`, and `BLUEPRINT_RECONCILIATION.json` `NO_VERDICT_AFFECTED` (`docs/audit/REBIND_DELTA_REVIEW_20261125.md:260-270`). Cells to re-classify: row 55 (13), row 46 `BP-OPS-SIGNAL-001` and row 9 `BP-SESSION-REVOKE-001` (`:262-264`). The rows 50/51 addendum is an author record that "settles nothing" (`:274-277`). Current digests (run C12): spec `24f25601…`, register `da27cf79…`, `BLUEPRINT_RECONCILIATION.json` `79a75083…`. The last one differs from the `3d907c46…` that the reconciliation pins (run C14), so this is a new delta with no review yet | `ERRATA-2026-11-25.md:22-24` disposition |
| **Second independent classifier (O-9) — "classifier B"** | **No tracked file names a classifier B; its run could not be inspected.** The existing per-ID run classified 407 IDs: 96 are eligible for an exclusion (both records non-fit) and 97 disagree (`docs/audit/PROFILE_R1_O9_CLASSIFICATION_20261125.md:481-486`). Rows 50, 51 and 55 have no classification at all: row 55 needs "both independent classifications before enablement" (`REBIND_DELTA_REVIEW_20261125.md:240-241`; `ERRATA-2026-11-25.md:62`) | See the two lists after this table |
| **Third row id (C-3)** | **Assigned, not yet owner-signed.** `BP-ENROLMENT-BATCH-001` was assigned by delegated decision (`ERRATA-2026-11-25.md:57`). Its register row exists (current register `da27cf79…` equals R2 draft `:166-167`). `LIST_A_OPERATION_IDS` holds 55 ids, row 55 included (`backend/src/auth/role-grants/first-school-role.catalogue.ts:31`; run C9). Three things remain: the R1 amendment needs the owner's signature (`ERRATA-2026-11-25.md:67`); the acceptance text is missing (`REBIND_DELTA_REVIEW_20261125.md:250-253`); and the row reuses `BP-ENROLMENT-CREATE-001`, which the reconciliation holds at REJECT (`:254-256`) | — |
| **Bearer denial for RG-C6 (LB-34)** | **The test exists and passes in process; it is not recorded as RG-C6 evidence.** `fr-004-credential-channel.spec.ts:60` and `adr007-execution-envelope.spec.ts` "BFF-only profile denies Bearer" pass (run C7). RG-C6 still says "the LB-34 Bearer-denial test result on `dev` (not yet recorded here)" (`docs/product/receipts/profile-r1/RG-C6.md:29`), and its 24 covered cells stay PENDING until that result is recorded (`:92`). No test file carries an LB-34 Bearer-denial tag (run C7, `git grep LB-34`). Undecided: whether an in-process test meets "LB-34 tests a direct Bearer call to an enabled operation" (`PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:289`) or whether a deployed-artifact call is needed | `ACKNOWLEDGEMENT.md:48` |
| **K14 reconciliation drift** | **DRIFT.** `reconcile.py --check` prints `CHECK DRIFT`, exit 1 (run C12). A read-only dry run shows the only change: 2 lines per output file, the `BLUEPRINT_RECONCILIATION.json` digest `3d907c46…` becoming `79a75083…` (run C14). That file was last changed by `d2bd45139a` "refresh reconciliation pins after the declaration change". No row, control or cell outcome changes | `ERRATA-2026-11-25.md:7-12` |
| **LB-06-ACCOUNT-STATUS acceptance** | **Not ratified.** A grant-independent authority path is known (`RolesGuard` over `user_roles`) (`ERRATA-2026-11-25.md:68-70`). The R2 request must ask the owner to ratify or reject it (`:41`) | — |
| **Rebind review findings S1-1..S1-3, S2-1** | **Not verifiable from dev.** The review lives on branch `review/rebind-20261125` (`ERRATA-2026-11-25.md:45`) and is not in the dev tree (run C14, `git ls-files docs/audit`). Closing them is a window condition (`:73`) | — |
| **Register rows through a code lane; tightened acceptance text (S3-2); privacy-rights addendum reference** | Open: window condition (`R2 draft:182-183`); disclosure (`:191-192`); blank owner field (`:204`) | — |

What classifier B's output must contain, read from O-9 and the delta review:

- a blind, per-acceptance-ID FIT/PARTIAL/MISFIT class with a one-line reason,
  in the shape of `PROFILE_R1_O9_CLASSIFICATION_20261125.md:13-43,64-69`;
- the input digests it read, pinned to the current bytes (`356a3f2f…`,
  `24f25601…`, `da27cf79…`);
- per-cell classes for the 13 row-55 cells and the 26 row-50/51 cells, which
  the existing run never classified (`REBIND_DELTA_REVIEW_20261125.md:240-249,293-300`);
- a blindness and independence disclosure.

It cannot meaningfully classify the row 50, 51 or 55 cells until their
acceptance IDs have `PRODUCT_SPEC.md` text (R3-F1, `:250-253,298-300`).

Where it is consumed:

- the PROFILE-R1 receipt rows "Case exclusions" and "O-9 second
  classification" (`PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:159-160`): only IDs
  that both records class PARTIAL/MISFIT may carry an exclusion receipt
  (`:297`);
- the regenerated reconciliation;
- the PROFILE-R2 binding.

### 2.3 The owner's act, in one sentence

The owner signs one file, `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md`
(the finished form of the draft). That file binds the rebind commit, the
profile digest, the `PRODUCT_SPEC.md` digest, the register digest, the
regenerated reconciliation JSON and MD digests, the TRUST-R2 reference and the
R1-amendment yes/no (`R2 draft:196-209`). The signature is an owner-authored
commit that GitHub shows as Verified, or the owner's own PR approval
(`docs/product/owner-decisions/OWNER-DOC-001.md:14-17`;
`ACKNOWLEDGEMENT.md:5`).

The digests as of today (run C12) are:

- profile `356a3f2f3081b3181da3cb84294d95f83bfb7e0cc205f63edb51801fea4381ce`;
- spec `24f25601c80f164f2039bd74666a9de8e8528b2a90ffd21d52d53bc249938c2a`;
- register `da27cf792f323aceb218a38803a88fbd5cf01f2bb135971d04548d0643ccdc87`.

The reconciliation digests are not final while `--check` drifts. Any
prerequisite above that edits the spec, register or profile changes these
digests, so they must be recomputed at signing time. Commit `ad4df21bda` was
signed by the agent with the owner's SSH key on a chat instruction (2.1).

What the owner does with their own hands:

1. On their own machine, set `gpg.format ssh` and `user.signingkey` to the key
   GitHub already verifies (`SHA256:sYw5s4…`).
2. Read the digests in the request.
3. Make the signed commit, or approve the PR, themselves.

The owner should type it, because the agent-made PROFILE-R1 commit bound more
than the owner's "yes" covered (`ERRATA-2026-11-25.md:28-41`). For activation
receipts the ADR already says "agents may draft the receipt, never sign it"
(ADR-007 `:600-601`).

**Time (estimate, not measured):** about 5 minutes of mechanics, plus the
reading. The window itself needs the owner present (`ERRATA-2026-11-25.md:74`).

**Money:** none. This is confirmed: the launch packet prices the profile
receipts at 0 one-time and 0 monthly, "Owner time"
(`docs/ops/LAUNCH_PACKET.md:100`). The signing key is already registered and
verified (run C13). No hardware token is involved: those are for the
release-authority keys in section 3, not for git receipts.

---

## Section 3: what truly needs production, and so waits for launch

| Item | What it needs | What can be rehearsed locally without weakening anything | What must never be simulated |
| --- | --- | --- | --- |
| **Real key ceremony** | **People:** the owner alone (single signer, `OWNER-RELEASE-001.md:25-30`), plus a backup contact only if the owner names one (ADR-007 `:131-135`). **Hardware:** boot-root T1 plus T2 sealed at a separate location, release-approver T3, emergency-disable T4 (`:355-361`); an offline hardware root with a backup and a non-exportable online key (`OWNER-RELEASE-001.md:56-61`); PIN and touch on every signature (ADR-007 `:390-392`). An earlier record priced "five YubiKey 5C NFC ... about USD 55-75 each" (`OWNER_DECISIONS_2026-10-07.json:6085`); the launch packet lists the cost as not established (`LAUNCH_PACKET.md:99,477`). **Hosting:** none for the ceremony itself | The procedure and the admission path, end to end with disposable software keys (TRUST-R2 item 4). That is section 1.4 | Any real private key passing through an engineering session, the repository, CI, logs or runtime configuration (`OWNER-RELEASE-001.md:59-60`; BR-22 `:1112`). "no agent holds, drives or signs with a real key" (ADR-007 `:391-392`) |
| **Production boot policy** | Installed on the real deployment target through the owner-controlled protected configuration path (`:377-383`), on Vercel or the ADR-009 self-hosted instance (`:341-347`). The receipt is root-signed by the owner (BR-1..BR-6, `:1075-1080`), the target identities are real (BR-23, `:1113`), and the anti-rollback row is durable (D-AC12-5, `:1136-1141`). Every key id is registered for exactly one environment (`:370-375`) | The same loader with a disposable root and a local target key (`self-hosted:<instance>:<env>`), exactly as the P2 serve test does. A rehearsal must run what production runs (`:500-503`) | A staging or test key in a production policy (`:371-375`); test receipts as installation evidence (BR-16 `:1100`) |
| **AC-012** | Every owner decision receipt. A per-manifest live-activation receipt, with a separate one for the production first-school `DISABLED → STAGED` (`:999-1009`, `:582-602`). That receipt names the revocation SLO re-measured on the real target (`:592-593`), requires `git rev-parse <staged>^{tree}` to equal `<main merge>^{tree}` (`:596-597`), and requires the D10-7 compromise game-day receipt (`:598-599`). Also the rollback floor (`:868-874`) and a real host (`LAUNCH_PACKET.md:68`, row 1, "Decide the production host") | The game day "on staging with staging keys" (`:863-866`); the pause stop (`:875-878`); the read-only fallback manifest kept `DISABLED` (`:879-883`); the first SLO measurement (`OWNER-RELEASE-001.md:46-53`). Each of these is required before production, and none is a substitute for it | AC-012 itself (`:85-86,1010-1011`); any activation receipt labelled `production` (`:594`) |

**Launch-packet lines this produces:**

- row 32, "Release-signing keys": tokens or key service, cost NE, then the
  offline ceremony and "one owner receipt per release step"
  (`LAUNCH_PACKET.md:99`);
- row 33, the profile receipts: cost 0 (`:100`);
- the unpriced item 26, "Release-signing hardware tokens or cloud key service
  cost" (`:477`);
- row 1, the production host (`:68`), which the boot-policy installation and
  AC-012 depend on.

---

## Section 4: one page for the owner

What I can finish alone on this laptop, free: run the backend in real
production mode in Docker with a throwaway practice key, and show it serves the
allowed school operations and refuses everything else. Today it refuses
everything. The checking code is built and tested; missing are the container
setup, entries for 24 of the 55 first-school operations, and a stand-in for
your profile approval, clearly labelled. A practice key never counts as a real
approval. One related question is yours: which login counts as "the owner" on
the release controls (OPEN-8). The practice run can skip it.

What you will be asked to do, once: sign PROFILE-R2 and the row 50/51/55
amendment, in one sitting where you are present, after the reviews in section 2
are closed. Use your own GitHub-registered SSH key, or approve the PR yourself.
It costs nothing and takes minutes plus reading time. Please type it yourself:
last time the agent's commit bound more than your "yes" covered.

What waits for launch and costs money: the real signing keys (hardware tokens,
price not confirmed), the key ceremony you do alone and offline, installing the
real boot policy on a real host, and the go-live receipt (AC-012). The rules say
practice keys and local runs can never stand in for these, and they need a host
you have not chosen or paid for.

Proposed re-scoring (proposal only):
- Local proof: worth 50, about 70% done = 35. Container run, allowlist and control plane missing.
- Owner signature: worth 20, about 50% done = 10. TRUST-R2 and R1 signed; R2 and its reviews open.
- Production keys, boot policy, AC-012: worth 30, 0% done = 0. Only rehearsals can start before launch.
- Total about 45, against 72 shown. 72 fits only if the third part is left out of the item.

---

## 5. Commands run in this job (evidence)

| Run | Command | Result line |
| --- | --- | --- |
| C1 | `npx jest --maxWorkers=3 --json ... src/release-authority/release-auth-p2-serve.e2e.spec.ts` | 22/22 passed, including `P2 serve: BP-GRADE-PUBLISH-001 returns 2xx for a cohort member under ADR-007 admission` |
| C2 | jest (`--maxWorkers=3`) over 8 release-authority specs (staging loader, production loader, AC-012 wiring and receipt, manifest admission, negative battery, admission set, envelope e2e) | `suites passed 8 tests passed 218 failed 0` |
| C3 | the same 9 specs, default reporter | `Tests:       240 passed, 240 total` |
| C5 | `node --test deploy/selfhost/tests/release-authority-preflight.test.mjs deploy/selfhost/tests/staging-release-root.test.mjs`; `node --test scripts/adr007-contract.test.mjs` | `# pass 10`, `# fail 0`; `# tests 6`, `# pass 6` |
| C6 | `node --test scripts/adr007-release-build.test.mjs scripts/release-artifact-build.test.mjs` | `# tests 18`, `# pass 18`, `# fail 0` |
| C7 | jest over `fr-004-credential-channel.spec.ts`, `adr007-execution-envelope.spec.ts`, `adr007-credential-policy-limits.spec.ts` | `suites 3/3 tests 87/87` |
| C8 | jest over `adr007-control-plane.spec.ts`, the controller spec, AC-003 and AC-004 | `suites 4/4 tests 134/134` |
| C9 | ts-node: `LIST_A_OPERATION_IDS` against `RELEASE_CATALOGUE_ENTRIES.requirement_id` | `list_a_ids=55 typed_entries=96 list_a_with_typed_entry=31 missing=24` |
| C10 | ts-node: auth-like and `/release-authority/` typed entries | `auth_like_typed_entries=9`; `release-authority-bindings-in-typed-entries: 0` |
| C11 | `grep -c` for `BRIGHTPATH_PRODUCTION_BOOT`, `RELEASE_BUILD_ALLOWLIST_JSON` and the others in both compose files and `.env.example`; `ls deploy/selfhost/docker-compose.release-local.yml` | `deploy/selfhost/docker-compose.yml:0`; `No such file or directory` |
| C12 | `shasum -a 256` of the profile, spec, register, reconciliation, ADR-007; `python3 .../reconcile.py --check` | `0bebb15a…ADR-007…`; `CHECK DRIFT`, `exit=1` |
| C13 | `git log --show-signature -1 ad4df21bda`; signature key fingerprint; `gh api .../commits/<sha>` (read-only); `gh pr view 742/720` (read-only); `git config --get user.signingkey` | `ad4df21bda: ssh-ed25519 SHA256:sYw5s4aqGAQ9TqFdgI6oCX8K8F978kICyJhTMHArGJQ`; `{"reason":"valid","verified":true}`; `"mergedAt":null,"number":742,"state":"CLOSED"`; `signingkey exit=1` |
| C14 | read-only dry run of `reconcile.py` (in memory, writes nothing) | `DRYRUN FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json: 2 changed lines` |
| C15 | `node scripts/check-release-authority-readiness.mjs` | `PASS: release security verdict BLOCKED (fail-closed, no profile approved or named)` |

Not run, on purpose: no Docker stack was started, and no Supabase command or
deploy was run. The canonical backend runner was not run. The jest runs above
are diagnostic only (`backend/AGENTS.md`).
