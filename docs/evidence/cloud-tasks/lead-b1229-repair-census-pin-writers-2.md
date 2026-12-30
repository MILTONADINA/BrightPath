# b1229 cloud repair: census pin writers, clause and gate (CTO ruling)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `fix/census-pin-writers-20261229` (head `0664d5206a`): no new branch; push only that branch; no amend, rebase or
> force; no pull request. Call no MCP tool. Merge current `origin/dev` as a plain merge first and again right before your final line; if dev's
> counts moved, run the writer's `--write` once.

This brief ORDERS the gate edit and the clause below; nothing else in any gate, floor or baseline changes.
1. CLAUSE `INV-VERIFY-240` (issued to this piece): one new clause in `PLATFORM_INVARIANTS_SPEC.md` saying, falsifiably: the G5.5 and G3.3 census
   pins live in their pin files; each pin equals the value measured by the spec's own measuring code; they are written only by
   `scripts/census-pins.mjs`; the writer refuses a move in a forbidden direction; the clause names the gate that enforces it. The two census specs
   keep the clauses they already cite.
2. THE GATE: add ONE new numbered gate to `scripts/ci-local-gates.sh`, additive only: it runs `node scripts/census-pins.mjs --check` and the
   writer's node test with its floor set to the measured count. INV-VERIFY-240 cites it. Run the no-gate-without-a-clause check, the
   spec-traceability check and the UNENFORCED baseline check (it must not grow), and compare traceability with a run on origin/dev.
3. DIRECTION RULES: "may grow, never shrink" stays (PROVISIONAL) ONLY for pins whose spec comment or clause says so today. For every other pin,
   do not guess: the writer refuses BOTH directions unless called with that pin's name. Test both. List those pins in your final line for a ruling.
Also run the two census specs, the writer's test, `[36]` `[43]` `[44]`, the backend type check and the "Detector self-tests" step of
`.github/workflows/gate-integrity.yml`. Append to `docs/evidence/cloud-reports/b1229-census-pin-writers-report.json`. Your final message is one
line: `BUILT census pin writers <head>: pins moved: <list>; writer rules: <which may grow>; named-only pins: <list>; tests red then green`.
