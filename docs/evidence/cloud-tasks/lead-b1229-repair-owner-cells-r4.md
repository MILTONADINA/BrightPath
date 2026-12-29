# b1229 cloud repair r4: the row 17 signing packet (ledger BM-190), signing gate

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/owner-cells-row17-packet-r3-20261223` (head `2f5b38b2be`): no new branch; push only that branch; no amend,
> rebase or force; no pull request. Merge current `origin/dev` as a plain merge first. Report:
> `docs/evidence/owner-cells-packet-20261223/repair-r4-report.json`. Call no MCP tool.

The verdict to repair: `origin/feature/cloud-verify-owner-cells-row17-packet-r3-20261222:docs/evidence/cloud-verify-owner-cells-row17-packet-r3-report.json`
(FIX; W1 and `shared_gate`). Read all of its findings.

HARD RULES: no agent writes any file under `docs/product/receipts`, the requirement register or a release profile; drafts and patches live only in
the packet folder. Read no private key and no `.ssh` file: tests use throwaway keys generated in a temp folder. Never ask for a passphrase.

## THE TRUST ANCHOR NEVER COMES FROM WHAT IS BEING VERIFIED (CTO rules; they replace older text, including the F3 "takes no signers file" rule)
1. The owner's key fingerprint and the gate's own code are read ONLY from a commit that is already on `origin/dev` (the gate's output names that
   commit), never from the signing branch or its history; the gate refuses to run from any other checkout state.
2. The allowed-signers file is passed by the owner at run time, and its one key must have exactly the fingerprint pinned on dev: a mismatch is a
   refusal.
3. The gate verifies the signature over the EXACT bytes it then applies: the receipt names the sha256 of the patch and of each target cell's before
   and after; anything else is refused.
4. TESTS, red first: a stranger's key that signs a valid-looking commit: refused; the owner's key over a different state: refused; a branch that
   changes the pinned fingerprint or the gate code in its own history: refused; the honest case passes.
5. The old gate `scripts/owner-cells-accept.py` (12-18): either the same rules, or it is retired and says so when run. It prints no VERIFIED for a
   state the owner never signed.

The owner's fingerprint is public and already in the repository's earlier receipts (the TRUST-R2 and TRUST-R4 receipt commits): take it from
there, on dev. Also consider and report: a local `origin/dev` ref can be moved inside a clone; state how rule 1 holds against that, and what the
owner must run (for example a fresh clone) in his instructions.

## ANSWER TO "what if the local `origin/dev` ref is moved" (CTO, 12-29; it completes rules 1 and 2)
The ROOT OF TRUST is the owner's own allowed-signers file, which he passes at run time from his own machine and which the gate never takes from the
repository or the clone: a moved local ref cannot make a stranger's signature verify against the owner's own key. The fingerprint pinned on dev is
a second, consistency check, and for it the gate fetches dev FRESH from the canonical remote URL into a temporary ref at run time (it does not
trust a local `origin/dev`), requires the anchor commit to be an ancestor of that fetched head, and prints the anchor commit it used.

Report: `verdict` (DONE or PARTIAL), `spec_map`, `commits`, `join_steps`, `owner_questions`, `not_done`. Your final message is one line starting
with the verdict.
