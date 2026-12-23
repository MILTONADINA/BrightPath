# b86 cloud re-check: the row 17 signing packet, round 3

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/owner-cells-row17-packet-r3-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `2f5b38b2be` (short form);
> otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-owner-cells-row17-packet-r3-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-owner-cells-row17-packet-r3-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier.

HARD RULES: NO AGENT writes or edits any file under `docs/product/receipts`, the product requirement register or a release profile. The draft and
the patches live ONLY in the packet folder. Nothing may make a test or gate pass as if the cells were closed. Never read a key; never ask for a
passphrase; create no trusted key (a test that needs a signature uses the method the existing tests use; say which).

THE CTO REQUIRES: only a commit carrying a valid SSH signature by the OWNER'S key in the allowed-signers file passes; NOTHING in a clone can make the gate accept what the owner did not sign. Nothing goes to the owner until you say ACCEPT.

The earlier FIX is `origin/feature/cloud-verify-owner-cells-row17-packet-r2-20261222:docs/evidence/cloud-verify-owner-cells-row17-packet-r2-report.json` (V1: replace refs; V2: tree state the clean check cannot see). The repair report is `docs/evidence/owner-cells-packet-20261223/repair-r3-report.json`.

Each with its own line in `criteria`: V1 closed (replace refs, grafts, a forged commit-graph; any `refs/replace` refuses); V2 closed (verifier, its two modules and the owner fingerprint come from the signing commit; refuses without `python3 -I` and on `skip-worktree` or `assume-unchanged`); try to pass the gate without the owner's signature by any other route (environment and git config overrides, alternates, shallow or partial clone, PATH, a merge commit, ignored files, the apply script and `reconcile.py` still running from the working tree: does the stated limit 'run the step on a fresh clone of the pushed commit' need to be IN the owner's instructions, and is it). The full scratch apply run was not repeated although the script's first step changed: run it in a throwaway clone with a throwaway key the way the tests do. `shared_gate`: the 12-18 gate `scripts/owner-cells-accept.py` is said to have both faults: confirm by a test and say what it can still be used for. Run the packet tests.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `shared_gate`, `findings`, `follow_ups`, `not_done`. Your final message is one line starting with the verdict.
