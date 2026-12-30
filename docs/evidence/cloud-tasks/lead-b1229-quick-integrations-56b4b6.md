# b1229 QUICK verifier: integrations

> CLOUD FORM (CTO, 2026-12-29, order O101). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`;
> THIS BRIEF WINS. Base branch `feature/cloud-b1229-item-integrations`; `git rev-parse --short=10 HEAD` must print `56b4b67ce2`, else stop and report. Deliver ONE new branch `feature/cloud-verify-b1229-q-integrations-56b4b6`
> cut from that head, holding ONLY `docs/evidence/cloud-verify-b1229-q-integrations-56b4b6-report.json`; push only that branch; open no pull request. Call no MCP tool.

READ-ONLY and QUICK: about 20 minutes. Read the whole diff against `origin/dev` (`git diff origin/dev...HEAD`); run at most the branch's own test
files. No other runs, no style, coverage or optional-check findings. Start with the J138 and J192 routes, guards, services, catalogue rows and migrations (`git log origin/dev..HEAD`; the builder report is under docs/evidence/cloud-reports). Answer four questions, each with file:line:
1. Can anyone act or read without a stored grant, or outside their tenant or school?
2. Can money be lost, doubled, changed unseen, or handled as a number?
3. Does ending, approving or revoking skip the second person or the state check its feature asks for?
4. Is a secret, a stand-in or a weakened check in it?
`verdict` is exactly ACCEPT or FIX. MEDIUM or HIGH means FIX; anything smaller is listed with the ACCEPT. A large diff: cover the routes, guards,
services and migrations first and list in `not_done` what you did not read; an unread area that writes money or admits people means FIX is possible
only on a finding, never on doubt: say what was not read. The repository is public: name weaknesses by id and file, never with exploit steps.
Report fields: `verdict`, `head` (`56b4b67ce2`), `answers` (1-4), `findings` (severity, title, file:line), `not_done`. Your final message is one line
starting with the verdict.

ALWAYS (CTO 12-30): run the whole `backend/src/release-catalogue` folder and `backend/src/release-authority/production-mode-admission-census.spec.ts`,
and check that every new operation id has at least three segments. A two-part id stops the production backend from starting. (This run is in addition to the branch's own test files.)
