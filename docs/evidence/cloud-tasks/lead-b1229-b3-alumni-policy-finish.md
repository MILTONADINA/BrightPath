# b1229 cloud build: alumni-policy-finish

> CLOUD FORM (CTO, 2026-12-29). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/q-integration-8t-20261229` (at `79de247827`, the tertiary screens lane); merge the current `origin/dev`, then merge
> `origin/feature/build-tertiary-alumni-policy-screens-20261229` (`a2ee155470`; its alumni screens REPLACE the ones on the base). Deliver ONE new branch `feature/cloud-b1229-b3-alumni-policy-finish`; push only that
> branch; open no pull request; merge nothing into dev; no rebase, no force. Call no MCP tool.

FINISH one piece: alumni policy screens (J137 J173-J179). A verifier answered FIX on `a2ee155470`. Read
`git show origin/feature/cloud-verify-b1229-q-tertiary-alumni-policy-a2ee15:docs/evidence/cloud-verify-b1229-q-tertiary-alumni-policy-a2ee15-report.json`.
MONEY (ledger BM-293): amounts in currencies whose ledger minor unit differs from Intl's are 100 times off.
`apps/portal/src/components/governed/values.ts` (about lines 5-6) takes the exponent from Intl. Use ONE exponent source, the one
`currencyMinorExponent` in `payment-operations-money.ts` uses (ISO_4217_MINOR_EXPONENT), for every screen on this branch; an unknown currency is
refused. `pages/alumni/policies/CostOwnerTab.tsx` (about line 70) sends the raw text as `amountMinor` when conversion fails: send nothing and show
the error. Also the report's F5 (the approver sees budget reference, expiry and dates before approving) and F6 (OpenAPI). No stored row is changed.
This branch, once its delta verifier accepts it, IS lane 8t.
FIX ONLY that, in ONE commit after the merges (a delta verifier judges that commit alone). Never weaken, skip or delete an assertion or a guard.
Run only the specs concerned and the type check. NEVER regenerate the Dart client. Name the fix commit in your report as `fix_commit`.

The repository is public: no secret or personal data; never read .env or settings files. No requirement register, release profile, enabled-screens,
receipt, gate, baseline, workflow or protected file edit; no `as any`. Services 200 lines or fewer, controllers 150, portal files 300.
Report `docs/evidence/cloud-reports/b1229-alumni-policy-finish-report.json`: `verdict` (DONE or PARTIAL), `head`, `fix_commit`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.
