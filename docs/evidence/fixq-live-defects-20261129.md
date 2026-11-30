# Live-defect commits held back (triage table b, row 74 part a)

Row b:74a: "Live-defects commits (3ea0976b40, 643ac7461f, f957c3bd17, 0bdb11917c) not on dev".
Row 74c (f957c3bd17, the CSRF rebase) belongs to another job and was skipped.

## Verified on this tree

Still true. None of the four shas, nor the follow-up heads c5dab9008f and
3d2ca2b241, were reachable from this branch (`git cat-file -e` failed for each).
`research.grant.issue` had no match in backend/src and the recovery helper had no
bearer cutoff wiring. I fetched the two follow-up branches from their clones
(`git fetch <clone> <branch>`) and cherry-picked with `-x`; no hand merge.

## Clause

- Research grant authority: INV-AUTHZ-001 (a role label is never a capability) and
  feature 77 FR-024 (docs/features/... line edited by e825849336).
- Recovery and password-change session end: NEW-CLAUSE. General text for the CTO:
  "A credential recovery or change MUST end every session of the identity on every
  store the platform authenticates from (BFF sessions, bearer sessions through an
  identity-wide cutoff on the session's authentication time, and provider
  sessions), fence them before the credential is written, and keep the session
  the recovered user opens afterwards. A failed provider revoke is owed by the
  fence and reconciled, never dropped." Feature 42 FR-016 / feature 05 FR-003 are
  the product lines.

## What was picked (in lineage order, all with -x)

- 3ea0976b40 research.grant.issue required, self-grant refused
- 643ac7461f recovery revokes bearer sessions as well as BFF sessions
- 3bbf370022 docs: GDPR clinical erasure spec gap record
- 0bdb11917c the verifier pins (test first, see below)
- recovery follow-ups from w-recovery-revocation-complete-1128 (3d2ca2b241):
  46c378f313, 4a1791918e, 46b077ce3d, e9682f4d4f, 4869c4f68c, 144f3579a5,
  3d2ca2b241 (evidence record)
- research docs: e825849336 (FR-024 names research.grant.issue)
- 822a6e3489 (spec seeds FR-024 holder membership) was picked by mistake before
  I saw 3dc97365e0 conflicts; it is harmless on its own and left in place.
  c5dab9008f (docs record claiming completion) was picked and then reverted
  (revert commit) because it describes work that is not on this branch.

## Test first

0bdb11917c's pin in fr-016-recovery-revokes-every-session-store.spec.ts ("the
runtime recovery ceremony wires the bearer cutoff to revokeAllUserSessions for
the recovering principal") was run after the base picks and before the recovery
follow-ups: it failed with `TypeError: Cannot read properties of undefined
(reading 'now')` at session-tracking.helper.ts:208, and passed after
46c378f313. The research window pins in
university-research-grants.service.spec.ts pass with 3ea0976b40 alone (14/14).

## Fixes needed because the packages met this tree (separate commits)

- fr-016-recovery-revocation.pglite-runner.cjs: the fixture had no FR-013
  ceremony values (the reader has no defaults, so every link issue refused with
  "Sign-in is temporarily unavailable.") and no native_session_revocations /
  native_session_custody_events tables (the fence now writes a custody row).
  Added the eight BFF ceremony values and the three migrations
  (20261120234000, 20261128171000, 20261128172000). 9/9 pass.
- university-research-grants.controller.response-shape.spec.ts built the service
  without its capability dependency (`requireCapability` of undefined); it uses
  the module's `grantingCapability()` double now.
- credential-change-fence.helper.ts: `revokeAllUserSessions` requires
  `custodyActor`; passed `'SERVER_POLICY'` like the sibling calls (same fix as
  0655ea7767 in w-b40-assemble-1129). tsc reported this one error before.

## Siblings swept

The picked recovery commits already sweep the FR-016 triggers (password change,
trusted devices, replay, provider revoke); see docs/evidence/recovery-revocation-20261128.md.
Research siblings (other routes that read grants by impersonated sub) are in
the blocked commits below, not in this tree.

## Mutation proofs

- Recovery: runtime wiring `revokeBearerSessions` replaced by a no-op. Both
  recovery specs failed (see the final report for the line); restored.
- Research: the `requireCapability` call removed from the grants service.
  university-research-grants.service.spec.ts failed (6 failed, 8 passed);
  restored, 33/33 pass across the three specs.

## BLOCKED: two commits edit migrations already on origin/dev

Per the CTO rule ("a commit that edits a migration which IS on origin/dev is
forbidden: stop on that one only"):

- 1cc22d3a33 edits comment-only revert-first lists in
  supabase/migrations/20261110124152_research_ethics_suspension_and_capability.sql,
  20261110124241_research_results.sql, 20261110124256_research_examiner_appointments.sql
  (all on origin/dev). Its new migration 20261128110000_research_grant_issue_capability.sql
  widens research_capability_grants_capability_check to admit research.grant.issue.
- 3e751ab375 edits the comment-only list in
  20261110124039_research_draft_lineage_and_grants.sql (on origin/dev). It adds
  grant expiry and revocation (20261128110100_research_data_grant_lifetime.sql).
- Dependent and therefore also not picked: 3dc97365e0 (conflicts with
  3e751ab375's files: DU/UU on the grants service and FR-024 spec). Not carried:
  the later holder/lifetime follow-ups that live in w-b40-assemble-1129.

Consequence on this branch: 3ea0976b40 requires research.grant.issue, but until
1cc22d3a33's migration is on the branch no database row can hold that capability,
so POST /university/research/:id/grants fails closed for every caller.

## Open questions

1. The four edits to on-dev migrations are comment lines only, produced by gate
   [73] (check-restore-note-dependencies --write). Options: (a) authorise
   editing those four comment blocks (lowest cost, one cherry-pick each);
   (b) keep the old files and have the gate accept the revert-first list in the
   new migrations only (needs a gate change, medium cost); (c) leave grants
   fail-closed until the next batch (no cost, feature stays unusable).
2. Who may hold a research grant is not defined by any document (dfebc6feab pins
   it as an open question).

## Wire-shape changes

None from the commits on this branch beyond the picks themselves. 3ea0976b40
adds a refusal on POST /university/research/:id/grants; openapi.json and the Dart
SDKs were not regenerated.
