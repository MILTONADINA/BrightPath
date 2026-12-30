# b1229 QUICK verifier: pickers-cohort-assignment

> CLOUD FORM (CTO, 2026-12-29, order O101). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`;
> THIS BRIEF WINS. Base branch `feature/cloud-b1229-pickers-cohort-assignment`; `git rev-parse --short=10 HEAD` must print `987c5db329`, else stop and report. Deliver ONE new branch `feature/cloud-verify-b1229-q-pickers-cohort-assignment-987c5d`
> cut from that head, holding ONLY `docs/evidence/cloud-verify-b1229-q-pickers-cohort-assignment-987c5d-report.json`; push only that branch; open no pull request. Call no MCP tool.

READ-ONLY and QUICK: about 20 minutes. Read the whole diff against `origin/dev` (`git diff origin/dev...HEAD`); run at most the branch's own test
files. No other runs, no style, coverage or optional-check findings. Answer four questions, each with file:line:
1. Can anyone act or read without a stored grant, or outside their tenant or school?
2. Can money be lost, doubled, changed unseen, or handled as a number?
3. Does ending, approving or revoking skip the second person or the state check its feature asks for?
4. Is a secret, a stand-in or a weakened check in it?
`verdict` is exactly ACCEPT or FIX. MEDIUM or HIGH means FIX; anything smaller is listed with the ACCEPT. A large diff: cover the routes, guards,
services and migrations first and list in `not_done` what you did not read; an unread area that writes money or admits people means FIX is possible
only on a finding, never on doubt: say what was not read. The repository is public: name weaknesses by id and file, never with exploit steps.
Report fields: `verdict`, `head` (`987c5db329`), `answers` (1-4), `findings` (severity, title, file:line), `not_done`. Your final message is one line
starting with the verdict.
