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

2. **A check you have never watched fail is not a check.** Nine verifications in this repo turned
   out to be wired to nothing while reporting green. Mutation-prove every test and gate you add:
   swap the old code back, watch it go RED, restore, watch it go GREEN.

3. **A round where an agent died, a gate did not run, or no build artifact was produced is
   INDETERMINATE — not clean.** The loop stops only at two consecutive genuinely-clean rounds.
   Mislabelling a round is the most damaging thing you can do here.

Branch: `audit/r92-mobile-only`. Never push to `main`. Never bypass `.husky/pre-commit`.
