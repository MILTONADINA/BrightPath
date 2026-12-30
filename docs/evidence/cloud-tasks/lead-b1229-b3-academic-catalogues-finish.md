# b1229 cloud build: academic-catalogues-finish

> CLOUD FORM (CTO, 2026-12-29). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1229-b2-academic-catalogues`; FIRST merge the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-academic-catalogues-finish`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

FINISH one piece: academic catalogues (items J165 J115 J168 wait on it). A verifier answered FIX on `e336190be9`. Read `git show origin/feature/cloud-verify-b1229-q-academic-catalogues-e33619:docs/evidence/cloud-verify-b1229-q-academic-catalogues-e33619-report.json`.
FIX ONLY its MEDIUM findings: tests of this piece that are red or cannot load. ONE commit after the dev merge. If a red is caused by product code
(a guard or refusal that answers wrongly), fix the product code so the refusal is right; never weaken, skip or delete an assertion, a guard or a test
to get green; if a test expects something the spec no longer says, write `questions` with your default and leave it. Run only the specs named in
the findings, and the type check.

The repository is public: no secret or personal data; never read .env or settings files. No requirement register, release profile, enabled-screens,
receipt, gate, baseline, workflow or protected file edit; no `as any`. Backend services 200 lines or fewer, controllers 150, portal files 300.
Report `docs/evidence/cloud-reports/b1229-academic-catalogues-finish-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing`, `questions`. Your final message is one line starting DONE or PARTIAL.
