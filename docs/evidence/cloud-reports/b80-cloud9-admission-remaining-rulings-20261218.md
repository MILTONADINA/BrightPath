ADMISSION RULINGS: 1 purposes now admitted per purpose, debt list 18 entries (none enabled in the first-school profile: yes), journey invitation issue+accept admitted in production mode yes (owner step: register cell 005 of BP-INVITATION-ISSUE-001/ACCEPT-001 is PENDING and owner-only, so with committed cells the real gates still refuse)

DELIVER: feature/b80-cloud9-admission-remaining-rulings-20261218 (BASE 5d50176b9). Head SHA: the commit that adds this file.

## What changed
- Q1 (INV-AUTHZ-355). New `release-authority/purpose-operation-admission.helper.ts` adds `PURPOSE_MULTIPLEXED_ROUTES`, which lists the 8 multi-purpose routes: invitations issue, accept and reissue; relationships establish, transition, revoke and list; my learners. It maps each purpose to the one catalogue operation it resolves to. Only one purpose is listed: the staff purpose of `POST /identity/invitations` (`identity.invitation.issue`, BP-INVITATION-ISSUE-001, list A row 10). Every other purpose resolves to no operation and is refused in a restricted runtime (the safe default).
- `manifestAdmitsRoute` no longer admits a listed route as a whole. New `manifestAdmitsPurpose` and `releasePurposeTermAdmits` admit one purpose at a time. `InvitationIssueGate` now uses `assertPurposeRequirementAdmitted` with the purpose read from the body (absent means staff). Development/test behaviour is unchanged, and the request is not read there.
- Accept: list A row 11 is `auth.bff.setup_complete`, which already serves only the staff purpose (`row.purpose !== 'staff'` refuses). The separate `identity/invitations/accept` handler has no catalogue operation, so it lists no purpose. The school-administrator invite (`identity.platform_administrator.invitation_issue`) serves a single purpose and keeps the route term.
- INV-AUTHZ-356: new census test in `production-mode-admission-census.spec.ts`. It runs the real gates over the admitted request. The three journey operations are admitted when named (201/200, reached), and the real gate admits with cells open. With the committed cells the gate refuses (005 PENDING). When the operation is omitted the request gets 503 and does not reach the domain. The guardian purpose is refused with cells open. Output: `FIRST_SCHOOL_INVITATION_JOURNEY ...platform...invitation_issue named=201 omitted=503 auth.bff.setup_complete named=200 omitted=503 identity.invitation.issue named=201 omitted=503 guardian_purpose=refused`
- Q2 (INV-AUTHZ-357): `static-set-debt-coverage.spec-helper.ts` names, for each of the 18 entries, the operations its set gates (not the set's contents), their rows, and the catalogue operations it guards. The new spec checks:
  - the coverage keys equal the debt keys;
  - each closed vocabulary equals its runtime constant;
  - each decorator vocabulary (@ReleaseOperation, @CounselingOperation, @PrivacyIncidentOperation) equals the ids declared in the source;
  - the learner-membership row map stays inside the named rows;
  - no covered row or operation is in list A (55 rows);
  - every covered catalogue operation is declared and none serves list A (asset.alert.list, communication.dispatch.accept);
  - the native offline route has no catalogue operation.
  The test passed, so no set needed converting.
- Re-targeted tests (no assertion removed):
  - In `runtime-operation-admission.helper.spec.ts`, the route-term example moved from ISSUE to REVOKE (a single-purpose route), plus a new ISSUE refusal test.
  - In `manifest-admission-remaining` case C, `namedUnderOwn` is now derived from the purpose table: reissue and accept are no longer named as a whole.
- Spec: INV-AUTHZ-355, 356 and 357 added; INV-AUTHZ-190 text points to them. INV-AUTHZ-358 is unused. No gate changes.

## Commands (last line)
- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` -> exit 0
- jest (src/identity + release-authority manifest-admission*, runtime-operation-admission, purpose-operation-admission, static-set-debt-coverage, production-mode-admission-census, staging-boot-policy), run 1 and run 2 -> `Tests: 939 passed, 939 total` (exit 0 both; includes the full census matrix comparison)
- backend tsc `--max-old-space-size=12000` -> exit 0, no output
- `npx eslint <10 changed backend files>` -> exit 0 (synckit warning only); `prettier --check` -> `All matched files use Prettier code style!`
- `node scripts/check-release-catalogue.mjs --selftest` -> `release-catalogue selftest: PASS (10 cases)`; `node scripts/check-release-catalogue.mjs` -> `... failures=0 ... unmapped_new=0 ...`; `node --test scripts/operation-catalogue.test.mjs` -> `# pass 23` `# fail 0`; `node --test scripts/check-release-catalogue-unmapped.test.mjs` -> `# pass 10` `# fail 0`
- `node scripts/check-spec-traceability.mjs` -> `PASS` (exit 0)

## Mutation proofs (restored with cp; restored run `Tests: 38 passed, 38 total` and census 356 `1 passed`)
- M1: `manifestAdmitsRoute` without the multiplexed check -> `Tests: 2 failed, 22 passed` (355 spec 4a + runtime spec)
- M2: add a guardian purpose to the table -> `Tests: 2 failed, 4 passed` (completeness + 4b)
- M3: add BP-ENROLMENT-CREATE-001 (list A) to the learner-membership coverage -> `Tests: 1 failed` (`... -> BP-ENROLMENT-CREATE-001`)
- M4: the issue gate ignores the body purpose (always staff) -> census 356 `Tests: 1 failed`

## Not run in cloud
Docker canonical verification, Postgres integration specs, full ci-local-gates, tsc at 6656 MB.

## Decisions needed from the CTO
- Owner step: the journey admits in production only after the owner settles cell 005 of BP-INVITATION-ISSUE-001 and BP-INVITATION-ACCEPT-001 (OWNER-ONLY; not changed here).
- Note, checked: `POST enrollments/:id/transfer` and `:id/complete` (enrollments-mutations.controller.ts) do not carry `LegacyProgressionReleaseGuard`, even though LEGACY_ENROLLMENT_TRANSFER/COMPLETE are in its vocabulary. Both routes have no catalogue operation, so they are refused in a restricted runtime. This is a dev/test-only gap. Fix it now or later?
- `STATIC_SET_EXCEPTIONS` lives in a spec file. Importing it re-runs that spec's tests. Move it to a spec-helper?

## LESSONS
- A function was deleted by my own marker-to-marker replace (`releaseTermAdmits` sat between the two markers) | restored from HEAD | python slice edit between two anchors with unseen code in between | the existing runtime-operation-admission.helper.spec.ts and tsc catch the class; the cause was running only one target test after the edit, so I now run every touched module after each structural edit | census failed with `releaseTermAdmits is not a function`, then passed after the restore.
- `npm ci --workspaces=false` (RULES install line) fails: `Missing: readdirp@4.1.2 from lock file` | used the pnpm-installed backend node_modules (jest, tsc and eslint ran from there) | backend/package-lock.json is out of sync with backend/package.json at BASE | a gate running `npm ci --dry-run` in backend would catch it; not added (it needs a clause id and a lockfile regeneration that needs network); named for the CTO | npm error log line above.
