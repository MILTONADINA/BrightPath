# b1231 operator release finish: J028 to J034

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/build-operator-claims-finish-20261231` (88164843ae: operator claims, roster AND live grant on every operator read and write, menu per person). Merge ee0e7c4766 (origin/feature/codex-operator-release-screens-20261231) and 62b607573e (commercial offer revoke and re-issue) into it. Deliver ONE new branch `feature/cloud-b1231-operator-release-finish`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-operator-release-finish-report.json` (verdict DONE or PARTIAL, head, one line each for J028 to J034, done or missing with file:line, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

## The work
- F1 HIGH: the backend tests that pass at 192eb45455 and fail at ee0e7c4766. A test module or an expected code is updated ONLY where the spec changed. The ones that show release.* and saas.* ids published to operators whom the route refuses are a REAL fault: publish an id only to a person whom the route would admit (88164843ae shows how).
- J032: lifting a suspension works for ANY suspension in force, chosen from a list, not only one made in the same visit. Lifting needs a second operator; suspending takes effect at once.
- J034: the tenant and subscription picker reads get catalogue rows and real-chain tests; an operator who may only grant trials can pick a trial offer; revoke and re-issue from 62b607573e is reachable from the same screen.
- Rows for all calls of the screens. J028 to J031 stay as they are.

## Verifier findings on ee0e7c4766 (verdict FIX), in full
- J028: DONE (suite failures in F1 apply to the whole commit)
- J029: DONE
- J030: DONE
- J031: DONE
- J032: MISSING: (1) catalogue rows and a real-chain admit/refuse test for the two reads its picker and dialog call (GET /platform/tenants, GET /platform/tenants/:tenantId/subscription); (2) the offer picker needs saas.catalog.manage, so a trial-only operator cannot choose an offer
- J034: MISSING: (1) the same two read rows and test; (2) a list of recorded suspensions to lift: the screen only lifts a suspension created in the same visit
- F1 HIGH (backend (8 suites)): 32 tests that pass at the parent fail at head. Causes seen: test modules lack PrismaService for PlatformOperatorGrantGuard (operator-drafts mounting, platform-subscriptions.controller, others); AS-AC5/AS-R3 expect PROFILE.CAPABILITY.NOT_GRANTED and now get the roster-unverified refusal; commercial-offers refusal (b),(b2) expect OPERATION.NOT_PERMITTED and get FORBIDDEN; the label-gated controller ratchet needs shrinking; 6 staging-projection tests (see F2). Suites: authority-source.capabilities, .no-drafter, .transition-route, role-grant-rebinding (one new case), operator-drafts.controller.mounting, platform-subscriptions.controller, commercial-offer.BP-SAAS-CATALOG-001.refusal, staging-operator-projection.INV-AUTHZ-045, staging-release-catalogue.adapter. Shown: jest at head 37 failed; the same files at 192eb45455: 6 failed
- F2 MEDIUM (backend/src/ux-journeys/staging-operator-publication.helper.ts (routeGateAdmits)): release.* and saas.* ids are published to a platform operator by grant alone while the route also asks for the signed roster, breaking 'an id is published exactly when its guard admits it'. Menus lead to refused screens; server enforcement holds. Shown: staging-operator-projection.INV-AUTHZ-045 failures; own probe of stagingOperatorPublication
- F3 MEDIUM (backend/release-catalogue-unmapped.baseline:1082,1088): GET /platform/tenants and GET /platform/tenants/:tenantId/subscription are called by the new screens and have no catalogue row; operator-release.http.spec.ts mounts neither controller. Shown: grep; baseline lines
- F4 MEDIUM (apps/portal/src/pages/tenancy-lifecycle/platform/OfferChoiceField.tsx:46): trial dialog reads the operator catalogue (saas.catalog.manage, commercial-offer.controller GET); saas.trial.start alone is not enough. An approve-only operator cannot list offers either. Shown: code; roster capability is per name
- F5 MEDIUM (apps/portal/src/pages/tenancy-lifecycle/platform/OperatorTerms.tsx:44,70-95): lift is offered only for the receipt held in component state; after reload or tenant change nothing can be chosen. Shown: code
- F6 LOW (apps/portal/src/pages/platform/cohort-profiles/US-08.5.ReleaseControlPage.test.tsx:92): changed tests only add mocks, assertions unchanged. US-08.5 now proves 'no write control for a read-only operator' (mock admits .read only), not 'the page has none'; the other two still assert the same server refusal behaviour (mock admits all). Shown: diff against parent
- F7 LOW (backend/src/platform (OperatorPicker)): the two picker reads need the live grant only, no roster entry; refused without grant, in support and tenant-bound sessions. Shown: probe
- F8 LOW (release control reads): after a roster is installed the screen's reads are refused until one write records the roster order (pre-existing design). Shown: probe: GET manifests/cohorts/offers 403 before any write
Repo-contract at head: I get 33 failed in 6 suites at head. The parent 192eb45455 has the same 33. dev e2c85bb443 has 32 of them; the one dev lacks is staff-grant-admission FR-003 'refuses once the staff grant has ended' (429 for 403). This commit adds none.
Not checked: preflight pins 245->248 (scripts/run-preflight-g3-4-postgres.mjs, preflight-g3-4.helper.mjs) not run: needs PostgreSQL
Checked and fine: Every probed route is 403 without grant, in a support session and when tenant-bound; off-roster operator 403 on reads and writes of offers, trials, suspensions and release control; writes without step-up refused; offer draft/approve audit written inside the transaction, approval compare-and-set; amounts stay decimal strings; no role-label door left on these routes; unmapped baseline: only 3 lines removed.

Migrations: you pick no number; if one is needed, ask in the report (`migration_numbers_needed`). Never change a migration that is on origin/dev; do not add a second copy of a table another branch creates. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register, enabled-screens list or receipts.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.


## CTO (06:15): J005 belongs to this piece
"Authorize commercial offer drafting and independent approval." It lacks: a real-route test; an operator with a live grant and roster entry (no PLATFORM_ADMIN user_roles row) admitted by the commercial offer routes; the ids published by GET /me/capabilities; a menu entry for /platform-admin/commercial-offers; every record it needs producible through the product. Report J005 on its own line. (The signed roster and boot policy on the host are the owner's.) Do NOT bring the roster loader of c79602a6d3: dev has its own.
