# b86 cloud re-check: the row 17 signing packet

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/owner-cells-row17-packet-r2-20261223`, NOT the base the rules file names. Use its current head and report it. Deliver
> ONE new branch `feature/cloud-verify-owner-cells-row17-packet-r2-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-owner-cells-row17-packet-r2-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier.

HARD RULES: NO AGENT writes or edits any file under `docs/product/receipts`, the product requirement register or a release profile. The draft and
the patches live ONLY in the packet folder. Nothing may make a test or gate pass as if the cells were closed. Never read a key; never ask for a
passphrase; create no trusted key (a test that needs a signature uses the method the existing tests use; say which).

THE CTO REQUIRES, shown by a test BOTH WAYS: only a commit carrying a valid SSH signature by the OWNER'S key in the allowed-signers file
passes; any other signature format, an unsigned commit, or a signature by another key is refused. Nothing goes to the owner until you say
ACCEPT on all four findings.

Judge the four findings of
`origin/feature/cloud-verify-owner-cells-row17-packet-20261222:docs/evidence/cloud-verify-owner-cells-row17-packet-report.json` as repaired, F3
hardest: try to pass the gate and the apply script without the owner's signature (PGP or X.509 armour, another SSH key, a caller-given
allowed-signers file, environment and git config overrides, a merge commit, a dirty tree). Report `verdict` (ACCEPT or FIX), `head`, `criteria`,
`findings`, `follow_ups`, `not_done`. Your final message is one line starting with the verdict.
