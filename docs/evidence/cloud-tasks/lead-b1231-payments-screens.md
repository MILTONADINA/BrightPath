# b1231 platform payments: screens and the missing steps (P8-62 P8-69 P8-70 P8-71)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1231-platform-payments-mount` (924033c8b8). Deliver ONE new branch `feature/cloud-b1231-payments-screens`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-payments-screens-report.json` (verdict DONE or PARTIAL, head, per item done or missing with file:line, tests with last lines, questions).

Money code. Read docs/evidence/cloud-reports/b1231-platform-payments-mount-report.json. BUILD what is missing:
1. School pay screen with a quote list route and list pickers, menu entry, catalogue rows.
2. A product route that publishes a quote.
3. Operator review and held-exit screen: durable draft and decision store, routes, audit in the same transaction, apply and return-owed effects, two different operators.
4. Bind the M-Pesa and Stripe SANDBOX adapters (no live key, no provider network call in tests); a scheduled re-drive of an unsettled paid row. School fee collection and platform payment stay separate.
If `docs/evidence/cloud-reports/b1231-verify-payments-mount-report.json` is on origin/feature/cloud-verify-b1231-payments-mount (look before your report), fix its HIGH and MEDIUM findings.
Migration number: 20261230010900 (yours alone). Before adding one, compare its name (without the number) with origin/dev and every origin/feature/q-lane-* and q-integration-8ac4 branch; never add a second copy. New table: tenant_id not null (or a named closed control-plane class in the report) and row security.
Spec row first, then failing test, then code. Only the tests the spec names. Never widen who is admitted. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register or receipts. Generated files come from their generators (never the Dart client). Portal: MUI only. Never base or merge on 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5; `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.

## VERDICT FIX on 924033c8b8: two HIGH, both yours (report on origin/feature/cloud-verify-b1231-payments-mount, 1bc3f6031e)
H1. A held payment has no exit: only the pure rule backend/src/platform-payments/platform-payment-held-exit.ts (about 30-49) exists and nothing calls it. BUILD the draft and decision store (migration 20261230010900), routes, audit.
H2. No school can pay: PostgresPlatformPaymentQuotes.publish and reserve (platform-payment-quotes.ts) have no product caller, so every school route answers 404 outside a seeded test. A product route publishes the quote; also quote list, screen, menu entry, sandbox adapter binding, sign-up join, scheduled re-drive.
