# b86 cloud repair: the row 17 signing packet, round 3 (replace refs and unseen tree state)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/owner-cells-row17-packet-r2-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `0f1c583448`
> (short form); otherwise stop and report. Deliver ONE new branch `feature/owner-cells-row17-packet-r3-20261223`; push only that branch; open no
> pull request; merge nothing into dev. Call no MCP tool.

RECHECK-ONLY: nothing in a clone can make the gate accept what the owner did not sign.

HARD RULES: NO AGENT writes or edits any file under `docs/product/receipts`, the product requirement register or a release profile. The draft and
the patches live ONLY in the packet folder. Nothing may make a test or gate pass as if the cells were closed. Never read a key; never ask for a
passphrase; create no trusted key (a test that needs a signature uses the method the existing tests use; say which).

THE CTO SPECIFIES: (a) verify the signature on the commit object read with replace objects disabled (`GIT_NO_REPLACE_OBJECTS=1`) AND refuse if any
`refs/replace` exists; (b) read the committed owner fingerprint from the commit (`git show` of the blob at the VERIFIED commit), never from the
working tree, and run the check with a clean interpreter path (ignored bytecode, `skip-worktree` or `assume-unchanged` edits must not substitute
it). Each with a red-first test that PLANTS the trick. Nothing in the packet is ever signed by an agent.

## Repair these two, and nothing else

`git show origin/feature/cloud-verify-owner-cells-row17-packet-r2-20261222:docs/evidence/cloud-verify-owner-cells-row17-packet-r2-report.json`:
V1: one real owner signature on an unrelated commit passes the gate through git replace refs (git reads `refs/replace/*` by default, so the signature
is checked over the commit's own bytes while tree and parent come from substitutes): every git call ignores replace refs (and grafts), and a failing
test first builds that case.
V2: tree state the clean check cannot see (ignored bytecode, `skip-worktree`, `assume-unchanged`) replaces the committed owner fingerprint: the gate
reads the verifier, its modules and the fingerprint from the COMMITTED objects (or runs from a fresh clone of the pushed commit, as the verifier's
follow-up suggests), never from the working tree; failing tests first.
Say under `shared_gate` whether the 12-18 gate (`scripts/owner-cells-accept.py`) has the same two, without changing its receipt.
Commit `docs/evidence/owner-cells-packet-20261223/repair-r3-report.json`. `git diff --stat origin/dev...HEAD -- docs/product` must be empty. Your
final message starts with `FOR VERDICT <head>`.
