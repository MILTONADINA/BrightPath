# b1229 QUICK verifier: named-permissions

> CLOUD FORM (CTO, 2026-12-29, order O101). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`;
> THIS BRIEF WINS. Base branch `feature/named-permissions-20261223`; `git rev-parse --short=10 HEAD` must print `e1108fe3c9`, else stop and report. Deliver ONE new branch `feature/cloud-verify-b1229-q-named-permissions-e1108f`
> cut from that head, holding ONLY `docs/evidence/cloud-verify-b1229-q-named-permissions-e1108f-report.json`; push only that branch; open no pull request. Call no MCP tool.

READ-ONLY and QUICK: about 20 minutes. Read the whole diff against `origin/dev` (`git diff origin/dev...HEAD`); run at most the branch's own test
files. No other runs, no style, coverage or optional-check findings. Answer four questions, each with file:line:
1. Can anyone act or read without a stored grant, or outside their tenant or school?
2. Can money be lost, doubled, changed unseen, or handled as a number?
3. Does ending, approving or revoking skip the second person or the state check its feature asks for?
4. Is a secret, a stand-in or a weakened check in it?
`verdict` is exactly ACCEPT or FIX. MEDIUM or HIGH means FIX; anything smaller is listed with the ACCEPT. A large diff: cover the routes, guards,
services and migrations first and list in `not_done` what you did not read; an unread area that writes money or admits people means FIX is possible
only on a finding, never on doubt: say what was not read. The repository is public: name weaknesses by id and file, never with exploit steps.
Report fields: `verdict`, `head` (`e1108fe3c9`), `answers` (1-4), `findings` (severity, title, file:line), `not_done`. Your final message is one line
starting with the verdict.

SCOPE (CTO 22:50; this replaces "read the whole diff"): judge ONLY `git show 7c5845f347 ae1a0c4913` (the three named-grant list reads and the
portal screen; a school administrator grants and withdraws named permissions; features/feature-30 FR-095 to FR-097). The grant and withdraw write
routes those screens call are already on origin/dev (backend/src/school-capability-grants): read them as far as the question needs. THE QUESTION
THAT MATTERS MOST: can someone give themselves or another person a permission they may not give, or act in another school? An earlier verdict on
7c5845f347 (branch feature/cloud-verify-named-grant-reads-20261222) was FIX only because its admitting case overrides SupabaseGuard while the
behaviour passed: do not count that again as a new finding. The later commit e1108fe3c9 is outside the scope; say if it changes an answer.
