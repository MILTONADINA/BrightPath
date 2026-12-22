REPAIR portal-tests-p1: 1 blockers fixed, 2 should-fix fixed, 0 left (all three were already repaired at BASE c3b4d0692; reproduced and re-proved here); plus 17 product defects fixed with failing-then-passing tests, the rest stay listed; decisions needed: medium-severity badge scale, PricingTiers min/max across currencies

- DELIVER feature/b80-cloud7-repair-portal-tests-p1-20261218 from BASE origin/feature/b80-cloud8-pt-p1-20261218 @ c3b4d0692 (the verdict reviewed fd1e9d8ec). HEAD: see the closing message / `git log -1`.
- Verdict 1 (BLOCKER, AuditLogViewer.test.tsx:63,66 `Array.at`): already replaced at BASE by `calls[calls.length - 1]`. Reproduced: restoring the fd1e9d8ec file gave `FAIL: error count rose 0 -> 2.` (TS2550 x2), exit 1; restored -> `PASS`. No other `.at(` in apps/portal/src.
- Verdict 2 (report missing): present at BASE (b80-cloud8-pt-p1-20261218.md, first line `PORTAL REAL TESTS p1: ...`).
- Verdict 3 (coverage): BASE reports it with the repo detector; re-run here: `portal vacuous tests: 7 (baseline 7) ...` / `PASS`, exit 0. Ratchet untouched.
- Verdict 4 (product defects): recorded at BASE in the -defects.md list; this branch fixes 17 of them (marked [FIXED-R] there), see below.

## Product defects fixed (8 commits, product + test only; each test failed before its fix, passed after)
- SecurityEventsList: backend 'high' fell through to the Info badge -> Warning.
- TenantDirectory: Active Tenants counted suspended tenants; failed read showed 0s -> ErrorState with retry.
- UsernameLoginForm: name= overrode register() names, so login was never called (proved on the real component).
- AppHeader: literal "0" in the notifications button. PaymentGatewayCard: only the first "_" replaced.
- UpcomingEventsCard: 24-hour differenceInDays made tomorrow read "Today" -> differenceInCalendarDays.
- AISettingsUsageSection: limit 0 shown as unlimited plus a stray "0".
- ActiveSessionsList, AuditLogViewer: read errors ignored (looked like "none") -> ErrorState + explicit empty text.
- SecuritySettingsPage: isError ignored, endless spinner -> retryable error.
- ConsentManager: no-user path never cleared loading; read failure showed toggles as unconsented.
- TextField, PhoneField: required now exposed as aria-required (native required not added, submit behaviour unchanged).
- AppSidebar, IconSidebar, FloatingMenu: duplicate React keys for same-titled items.
- MobileCard: role=button/tabIndex only when clickable.
Mutation proofs: every new test was run red before the product edit (vitest "×" lines in session); UsernameLoginForm, SecuritySettingsPage and ConsentManager were also re-reverted from HEAD after the fix (1-2 failed) and restored (pass).

## Commands (last lines)
- `pnpm --filter @brightpath/portal run typecheck`: `PASS` (exit 0) at the final tree.
- `sh scripts/portal-vacuous-test-ratchet.sh`: `PASS` (7, baseline 7), exit 0.
- `npx vitest run <17 changed test files>` run 1 and run 2: `Tests  91 passed (91)`, exit 0.
- `npx vitest run <25 test files importing a changed product module>`: `Tests  136 passed (136)`, exit 0.
- `npx eslint <all changed files>` (apps/portal): exit 0.

## Not run in the cloud
- Full portal suite, ci-local-gates.sh, Playwright e2e, canonical backend battery (no backend change).

## Decisions for the CTO
1. Security event severity scale: 'medium' still shows Info. Should medium map to Warning and high get its own label?
2. PricingTiersPage:57,64 "Lowest/Premium" use first/last item; tiers can be in different currencies, so min/max needs a ruling (left).
3. The BASE report's decisions 1-4 (doMock detector rule, expectTypeOf, defect owners, worker review) remain open.

## Left (listed in -defects.md with file:line)
- About 90 entries: error-as-empty states, missing confirmations, hard-coded data, policy/marketing claims (PrivacyDataSections.tsx:139), all need product decisions or larger changes. Same class found while sweeping: ChildAssignmentCard.helpers.ts:74, LicenseContractManagement.tsx:97 (differenceInDays; depends on column semantics).

## LESSONS (anomaly | instance fix | tool cause | class check | proof)
- My new UpcomingEventsCard test passed vitest but broke the typecheck (TS2322, invalid event_type) | used 'sports' | vitest is transpile-only (same cause as verdict finding 1) | the existing portal typecheck ratchet; run it before every push, not only at the end | `FAIL: error count rose 0 -> 1` then `PASS`.
- A new submit test could not type into inputs | moved it to the real-component file | the file's Input mock drops forwardRef, so register() never sees values | proposal: the vacuous detector or a lint rule should flag Input mocks without forwardRef in react-hook-form tests (not implemented: needs a ruling, it would raise the count) | debug DOM showed both fields undefined.
- `git stash` refused by the guard hook | used cp save/restore for mutation proofs | .claude/hooks/guard-dangerous-bash.mjs | none needed | command refused, nothing ran.
- Task prompt named the pt-p1 branch as BRANCH while R names it the reviewed branch, and its "2 new typecheck errors" were already fixed at its tip | treated it as BASE and re-proved the fix | the prompt was written before the tip commit | proposal: name the base commit in the prompt | `git log` shows c3b4d0692 after fd1e9d8ec.
