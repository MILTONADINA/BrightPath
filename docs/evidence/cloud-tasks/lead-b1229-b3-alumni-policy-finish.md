# b1229 cloud build: alumni-policy-finish

> CLOUD FORM (CTO, 2026-12-29). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/build-tertiary-alumni-policy-screens-20261229` (at `a2ee155470`); merge the current `origin/dev` first. Deliver ONE new branch `feature/cloud-b1229-b3-alumni-policy-finish`; push only that
> branch; open no pull request; merge nothing into dev; no rebase, no force. Call no MCP tool.

FINISH one piece: alumni policy screens (J137 J173-J179). A verifier answered FIX on `a2ee155470`. Read
`git show origin/feature/cloud-verify-b1229-q-tertiary-alumni-policy-a2ee15:docs/evidence/cloud-verify-b1229-q-tertiary-alumni-policy-a2ee15-report.json`.
MONEY (ledger BM-293): amounts in currencies whose ledger minor unit differs from Intl's (MGA, SOS and every other such code) are 100 times off. In `apps/portal/src/components/governed/values.ts` (and any other copy on this branch) take the minor-unit exponent from the same ISO_4217_MINOR_EXPONENT source the ledger uses, never from Intl; a currency it does not list is refused. Also `pages/alumni/policies/CostOwnerTab.tsx` about line 70 sends the raw text as `amountMinor` when conversion fails: send nothing and show the error instead. No stored row is changed. The same commit is taken into lane 8t, so keep it to these fixes.
FIX ONLY that, in ONE commit after the dev merge (a delta verifier judges that commit alone). Never weaken, skip or delete an assertion or a guard.
Run only the specs concerned and the type check. NEVER regenerate the Dart client. Name the fix commit in your report as `fix_commit`.

The repository is public: no secret or personal data; never read .env or settings files. No requirement register, release profile, enabled-screens,
receipt, gate, baseline, workflow or protected file edit; no `as any`. Services 200 lines or fewer, controllers 150, portal files 300.
Report `docs/evidence/cloud-reports/b1229-alumni-policy-finish-report.json`: `verdict` (DONE or PARTIAL), `head`, `fix_commit`, `missing`, `questions`.
Your final message is one line starting DONE or PARTIAL.
