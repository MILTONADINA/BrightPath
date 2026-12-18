# T6: triage the 25 old draft pull requests (#872 to #903) against the current batch head (read-only; deliver a report file)

BASE: `feature/first-school-integration-20261215` at commit 3cb2ce2e9d (fetch the branch, then `git switch -c <DELIVER> 3cb2ce2e9d`). DELIVER: `feature/b80-cloud3-draft-triage-20261217` (it will contain ONE new file: `docs/evidence/draft-pr-triage-20261217.md`).

## Situation

Cloud workers opened draft pull requests #872 to #903 on 2026-12-11. They were never assembled into a batch; since then dev and the batch branch moved a long way. Each draft is one of: already landed (same or better change is on the batch head), superseded (the problem was solved differently), still valuable (the change is not on the batch head and still applies to a real problem), or obsolete (the problem no longer exists).

## Do (read-only except the one report file; no GitHub writes of any kind)

1. Get each draft's head without the GitHub CLI: `git fetch origin "+refs/pull/<N>/head:refs/remotes/pr/<N>"` for N in 872..903 (some numbers may not exist or may be closed; record that). For each: `git log --oneline -1`, the merge base with the batch head, `git diff --stat <merge-base>..refs/remotes/pr/<N>`, the commit messages, and the files touched.
2. For each draft decide its class with evidence from the batch head's code: does the batch head already contain the change (search for the key added lines/functions/tests; `git cherry` and `git log -S` help), was the same problem fixed another way (name the commit or file:line), does the patch still apply (`git merge-tree` or a dry-run `git apply --check` of the diff onto 3cb2ce2e9d, in a scratch worktree under your temp dir, never on the deliver branch), and is the problem it addresses still real (read the current code).
3. For "still valuable" drafts: say what it would take to land it today (conflicts, tests that would need updating, which invariant clause it relates to), rank them by value to the deployment-readiness goal (security fixes and first-school journey blockers first), and note any that duplicate tonight's batch-80 branches (`git ls-remote origin 'refs/heads/feature/b80-*'` lists them; fetch and compare where a draft touches the same files).
4. Write `docs/evidence/draft-pr-triage-20261217.md`: a table PR | title | head SHA | class (LANDED / SUPERSEDED / STILL-VALUABLE / OBSOLETE / UNKNOWN) | evidence (file:line or commit) | applies cleanly (yes/no) | recommendation (close with reason / rebuild in batch 80 / keep). Then a short ranked list of the STILL-VALUABLE ones. Commit that one file and push the deliver branch.

First line of your report: `DRAFT TRIAGE: <a> landed, <b> superseded, <c> still valuable, <d> obsolete, <e> unknown (of <n> drafts found)`; then the ranked list of the still-valuable ones only (the full table is in the file).
