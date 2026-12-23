# b86 cloud verdict: the row 17 signing packet (two cells)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/owner-cells-row17-packet-20261223`, NOT the base the rules file names. Use its current head and report it. Deliver ONE
> new branch `feature/cloud-verify-owner-cells-row17-packet-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-owner-cells-row17-packet-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP
> tool. Never read a key; never ask for a passphrase; create no trusted key; write nothing under `docs/product`.

You are an independent, READ-ONLY verifier. Each with its own line in `criteria`, with file and line:
1. Is the receipt DRAFT's text exact and limited to the two cells (`BP-GLOBAL-AC-005`, `BP-GLOBAL-AC-006` of `BP-ACADEMIC-SUBJECT-001`)?
2. Does the patch change only those two cells and their mirror in the code table?
3. Can the apply script be made to run WITHOUT a valid owner signature? Try (unsigned commit, another key, a forged allowed-signers path,
   environment overrides, a dirty tree).
4. Does anything under `docs/product/receipts`, the requirement register or a release profile differ from dev on the branch (it must not)?
5. Nothing in the packet lets a test or gate pass as if the cells were closed.
6. NOTE (CTO): the portal degraded-network evidence for the subject screen is the test
   `BP-ACADEMIC-SUBJECT-001.AC-005.degraded.test.tsx`; the packet may cite it ONLY by the commit that is ON DEV after its pull request merges,
   never by a branch head; until then the packet stays DRAFT and is not shown to the owner. A citation of a branch head is a FIX; a placeholder
   marked MISSING is right.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings`, `follow_ups`, `not_done`. Your final message is one line starting with the
verdict.
