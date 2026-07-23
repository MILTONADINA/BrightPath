---
name: masterpiece-round
description: Run ONE round of the BrightPath masterpiece audit loop — detect (candidate-first, budgeted agents) → refute-by-default verify → fix ALL confirmed → central-verify via /docker-verify → commit+push. Use when the /loop directive fires, when asked to "run a round", or when resuming the loop after a break. Encodes every hard-won validity rule (false-zero detection, schema verification, per-surface verification) so a fresh session runs the loop optimally without re-learning.
---

# masterpiece-round — one loop iteration, done right

The standing directive: the loop STOPS only after **two consecutive
genuinely-different-angle rounds each find ZERO new-actionable findings**,
empirically verified — never assumed. One invocation = one round.

## Phase 1 — Detect (candidate-first; never broad-discovery agents)

1. Run `python3 scripts/audit-candidates.py all` — deterministic candidate
   lists for the recurring classes (edge-unchecked, counters, jsonb-set,
   raw-sql-tenant, dto-max). Seconds, reproducible, no tokens.
2. Add 2-4 FRESH angles disjoint from prior rounds (check the round history in
   the masterpiece-loop handoff memory before choosing — never re-run last
   round's angles as "fresh").
3. Dispatch SHORT agents (sonnet, ≤30 tool calls each, batch ≤5 concurrent)
   whose prompts CONTAIN the pre-computed candidates to adjudicate — never
   open-ended "hunt the repo" prompts. R75's 9 broad agents all died at 113min
   ("Connection closed") and their catches swallowed errors into `findings:[]`.
4. **Validity rule (the false-zero law):** a detection result counts ONLY when
   every agent completed (`agents_done == dispatched`, `agents_error == 0`).
   A stalled/killed/errored run is a FALSE ZERO — re-run the failed subset;
   never close a round on it.

## Phase 2 — Verify (refute-by-default)

- Every candidate finding gets an independent verification whose default
  verdict is REFUTED; CONFIRMED requires quoting the trigger and the corrupted
  state from the actual code.
- Any claim touching a DB column type/existence goes through the
  `prisma-schema-verifier` agent FIRST (R52 shipped two regressions off a
  wrong-model citation). Any claim about soft-delete visibility is checked
  against `student-soft-delete.helper.ts`'s documented intent — financial and
  academic history is retained BY DESIGN (R75 refuted 5 "leaks" whose fix
  would have understated revenue).
- Edge-function findings: use the `edge-function-auditor` agent's invariants;
  fixes must match the gateway's retry semantics.

## Phase 3 — Fix ALL confirmed

- Critical→low in the same round; defer NOTHING except owner-gated items
  (migrations, edge redeploys) and product decisions — surface those to Milton
  explicitly instead of silently choosing.
- Never invent DB columns or joins — no schema path means it's a product
  decision, not a fix (R75 HOD case).
- God-file caps: services ≤200 / controllers ≤150 / portal ≤300 / flutter
  ≤200; extract to `-helper.ts` when at the cap.
- New regression tests must be PROVEN to fail against pre-fix code
  (`git show HEAD:<file>` swap) — a locking test that never failed proves
  nothing.

## Phase 4 — Central verify (never trust agents' green claims)

Invoke the `docker-verify` skill and follow it exactly. Key laws it encodes:
`docker info` first (dead daemon = exit-0 false green); mount `backend/` with
the bp_nm/bp_npmcache volumes; PASS = 0 FAIL suites AND coverage ≥ 99/99/99/80;
`bash scripts/ci-local-gates.sh` = ALL PASS; edge tests via
`deno test --no-lock --no-check --allow-all`. Additional law learned 2026-07-23:
**never pipe a long test run through `tail` in a background command** — the
summary gets eaten and exit codes lie; write the FULL log + an explicit
`EXIT=$?` marker, then grep the log for the real summary line.

## Phase 5 — Close the round

- Commit with the round number and per-finding summary; push to origin/main
  ONLY when the full battery is green (see feedback_push_only_when_loop_done).
- Update the masterpiece-loop handoff memory: round number, find-count,
  severities, refuted list (so future rounds don't re-report), owner-gated
  additions.
- Round counts as CLEAN only if Phase 1 was VALID and produced zero confirmed
  findings. Two consecutive clean rounds with disjoint angles = loop complete;
  then surface the full owner-gated backlog (migrations via `supabase db push`,
  edge redeploys via /edge-deploy-drift, open product decisions).
