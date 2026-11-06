# Codex — start here

You are continuing a long-running audit loop on a live product.

**Read `docs/CODEX_LOOP_HANDOFF.md` in full before touching anything.** It contains the loop
protocol, the exact verification commands (with the gotchas that make them meaningful), the
invariants that decide most findings, the open blocker list with file:line, the owner-gated items
you must not attempt, and the failure modes that have already cost this project real cycles.

Then read `CLAUDE.md` (canonical rules) and `.claude/skills/masterpiece-round/SKILL.md`.

Three things that matter more than anything else you will read:

1. **Never invent a value.** No fabricated credentials, keys, IDs, endpoints, or config. If a real
   value cannot be derived from the repo, the finding is OWNER-GATED — say so. A fabricated
   `google-services.json` once made a build pass while push notifications silently never worked,
   which is strictly worse than the bug it "fixed".

2. **A check you have never watched fail is not a check.** At least fifteen verifications in this
   repo turned out to be wired to nothing while reporting green. Mutation-prove every test and gate
   you add: swap the old code back, watch it go RED, restore, watch it go GREEN.

3. **A round where an agent died, a gate did not run, or no build artifact was produced is
   INDETERMINATE — not clean.** A moving-tree verification is equally invalid.
   The loop stops only at the stopping condition in
   docs/architecture/MASTERPIECE_WORKFLOW.md (INV-VERIFY-053): ledger CLOSE
   conditions plus a fresh-process Tier A receipt on the same commit. A detector
   zero is not a stopping signal, and an INDETERMINATE run blocks the receipt for
   its module. Mislabelling a round is the most damaging thing you can do here.

Campaign status is read only from `scripts/masterpiece/state.json`; static
handoff prose is not a counter. R121's originally reported verification totals
are historical only because verification ran on a moving tree and gate `[39]`
failed at `be7589d0b`. The R122 takeover began with 29 formal findings and 469
supplemental candidates across 51 lanes. Those archived inputs are never final
confirmed/fixed counts: only the content-addressed R122 reducer and qualified
repeat receipts may update the ledger.

Historical integration record: PR #218 (`audit/r96` → `main`). Its instruction
to start R97 is superseded by the R122 recovery. Never push directly to `main`
and never bypass `.husky/pre-commit`.

Never run the Supabase CLI unattended on this Mac: its keychain prompt stalls background runs.
Validate migration replay with plain PostgreSQL in Docker; any real `db push` is OWNER-GATED.

The masterpiece stop condition establishes repository code convergence. It
does not authorize production migrations or edge deploys, credential/signing or
billing changes, or store submissions. Keep such repairs `FIXED-NOT-LIVE` and
surface the owner-gated backlog separately.
