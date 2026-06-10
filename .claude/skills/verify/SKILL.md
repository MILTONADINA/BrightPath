---
name: verify
description: Re-run the canonical verification battery (docs/audit/VERIFICATION.md) for one domain or all, emitting PASS/FAIL with raw evidence. Auto-invoke before marking ANY finding or register entry CLOSED.
---
Input: a domain (backend | portal | flutter | marketing | zero-lists | security
| live | all). Default: the domain of whatever claim is being closed.

1. Open docs/audit/VERIFICATION.md and run that domain's commands VERBATIM —
   they are calibrated (comment/test/generated-code exclusions). Do not
   substitute weaker variants.
2. Capture each command + its raw output (trim to the decisive lines).
3. Compare against the stated Expected column. Emit a table:
   | check | command | result | verdict PASS/FAIL |
4. Heavy ⏱ checks: run them unless a same-commit run already exists in the
   session — then cite that log (with commit hash + timestamp) as evidence.
5. Any FAIL ⇒ the claim being verified is NOT closed. Report what failed and
   stop — do not "explain it away".
6. Append the table to docs/audit/findings/verification-log.md.

For independent re-verification (step 7 of the audit loop), dispatch the
`verification-gatekeeper` agent instead of running inline — its clean-context
PASS is the only one that closes a register entry.
