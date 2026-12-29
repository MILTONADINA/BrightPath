# b1229 cloud builder: census pin writers

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base `origin/dev` (`484bfc1aa3` or newer; do not chase it). Deliver ONE new branch `fix/census-pin-writers-20261229`; push only that branch;
> open no pull request; call no MCP tool. This brief orders the pin move and the one new script; no other gate, floor or baseline changes.

PROBLEM: the counts pinned inside `backend/src/common/guards/release-operation-disabled.census.G5.5.spec.ts` (compiled, typed) and
`backend/src/common/tenancy/G3.3.catalogue-scope-census.spec.ts` (tenant routes and the per-guard counts) have no writer, so every two pieces that
add a route conflict on those lines and need a hand join. The G3.4 counts already have one (`scripts/preflight-g3-4-census.mjs`, or under
`scripts/lib/`: read it, it is the model, including its rule that refuses a shrink).

BUILD, tests first:
1. Each spec reads its pinned numbers from a small JSON pin file beside it: the same numbers as today, moved; nothing else in what the spec
   asserts changes (measured must still equal pinned; the spec still fails on any difference).
2. One script `scripts/census-pins.mjs` with `--check` and `--write` that measures each count with the SAME code the spec uses (export the
   measuring function; do NOT write a second measurer) and writes the pin file.
3. Direction rules, taken from the specs' own comments and clauses, enforced by the writer: a count that may not shrink (or may not grow) makes
   `--write` exit non-zero naming it. No flag overrides that.
4. A node test for the script: fresh passes; a stale pin fails `--check`; `--write` fixes it; a forbidden direction is refused.
5. The clause that cites each spec gets one sentence naming the writer (no new clause id). No gate floor is lowered, no baseline grows.
   `scripts/ci-local-gates.sh` changes only if a gate must call `--check`: then say so in your report (the CTO rules on it).

The ratchet-maintenance policy inventories every file with a `--write`-like mode: run `node scripts/check-ratchet-maintenance-policy.mjs` and
report its result; do not add yourself to a list without a `QUESTION:`. Run the two specs, your node test, `[36]` `[43]` `[44]`, the backend type
check and the "Detector self-tests" step commands of `.github/workflows/gate-integrity.yml`.

Report only, do not build: `backend/src/release-catalogue/release-catalogue.entries.ts` conflicts the same way; say in THREE lines whether
per-feature entry files would be safe. Report `docs/evidence/cloud-reports/b1229-census-pin-writers-report.json` (`verdict` DONE or PARTIAL,
`head`, `pins_moved`, `writer_rules`, `red_then_green`, `checks`, `entries_note`, `questions`, `not_done`). Your final message is one line:
`BUILT census pin writers <head>: pins moved: <list>; writer rules: <which may shrink or grow>; tests red then green`.
