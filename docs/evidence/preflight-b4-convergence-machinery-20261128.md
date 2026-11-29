# Preflight section B, part 4: engineering half of G8.3, G6.2, G8.2, G8.1

Date: 2026-11-28. Clone: `w-preflight-b4-convergence-machinery-1128`, branch
`feature/batch34-preflight-a-gap2-gate56-20261128`, base HEAD `ef4c19816d`
(merge base with `origin/dev` = `168780f766`). Lanes: `scripts/**`, `docs/**`.
The evidence table (`docs/release/V1_PREFLIGHT_EVIDENCE.md`) and the gap list
(`docs/release/V1_PREFLIGHT_GAPS.md`) were not edited; the replacement text
proposed for them is below. Status words follow the evidence table header:
MET only when the whole row is proven by re-runnable evidence.

Host note: the shared host ran at load average ~100 during this job
(`uptime` → `load averages: 107.83 93.27 73.05`), so wall-clock times below
are not representative.

## G8.3 — changed facts/source/control/evidence invalidate the anchor and restart the earliest phase

### Before (re-measured on this tree)

- The gap said there was no executable invalidation/restart proof. The
  machinery exists: `graph_authorities.convergence` (`scripts/masterpiece/graph_authorities.py:40–48`)
  refuses an active anchor whose `audit_input_fingerprint` differs from the
  current clean snapshot (`"canonical anchor is historical; current audit inputs differ"`),
  `assert_current` (:105–116) refuses evidence observed before a change, and
  `graph_lifecycle.pending` (`scripts/masterpiece/graph_lifecycle.py:1459–1473`) routes the
  ZERO node to `BOOTSTRAP_LEDGER, ANCHOR_INVALIDATION, LEDGER_RENEWAL, ZERO`.
  The only existing test of `assert_current`
  (`test_graph_authorities.py:184`) mocks the snapshot, and no test drove a
  real changed input through convergence into the scheduler.
- Gate [66] is red on this tree, before any change of mine:
  `python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root .`
  → `FAIL: ledger[111] regression_test backend/src/grades/grade-upsert-one.helper.spec.ts changed since CLOSE`
  (and 7 more, entries 111, 117, 126, 128, 135, 149, 150, 151), exit 1; the
  floor block → `Ran 74 tests in 0.803s` / `FAILED (failures=1)`
  (`test_real_state_ledger_passes_integrity`). Cause and repair: see G8.2.

### Built

- `scripts/masterpiece/test_anchor_invalidation.py` (6 tests). A real git
  fixture; source identity from the real `control_plane.require_clean_snapshot`
  and `audit_input_fingerprint`; only the state/anchor documents are supplied.
  It changes exactly one bound input class (source
  `backend/src/...service.ts`, control `scripts/check-*.mjs`, evidence
  `docs/evidence/gate66/*.json`, clause `docs/architecture/specs/*.md`) and proves:
  the anchor is refused as historical; evidence observed before the change is
  refused (`inputs changed`); an uncommitted change is refused (`not clean`);
  and on the real engineering graph the scheduler restarts at `ZERO` with
  `BOOTSTRAP_LEDGER, ANCHOR_INVALIDATION` instead of advancing to `REPEAT-1`.
  Negative control: a change to the mutable output `scripts/masterpiece/state.json`
  does not invalidate the anchor.
- Gate [66] (`scripts/ci-local-gates.sh`) now runs it; floor raised 67 → 80
  (74 existing + 6 new).

### Commands and result lines

- New test: `python3 -m unittest -v scripts/masterpiece/test_anchor_invalidation.py`
  → `Ran 6 tests in 161.772s` / `OK`.
- Mutation (the fingerprint `raise` in `graph_authorities.convergence`
  replaced by `pass`): → `FAILED (failures=8)`, with
  `AssertionError: GraphError not raised` (4 input classes) and
  `AssertionError: 'REPEAT-1' != 'ZERO'` (4 input classes). Restored with
  `git show HEAD:scripts/masterpiece/graph_authorities.py > …`.
- Restored, gate [66] floor block with the new file:
  → `Ran 80 tests in 306.392s` / `FAILED (failures=1)`; the one failure is the
  pre-existing `test_real_state_ledger_passes_integrity` (G8.2).
- `node scripts/check-spec-traceability.mjs` → `PASS`;
  `node scripts/check-gate-mutation-proofs.mjs` → `PASS: INV-VERIFY-001 — 98 gates, 133 checker invocations, 53 mutation proofs run before the checkers they certify, no masked status`.

### Proposed evidence cell (G8.3 / 192) — PARTIAL

> 2026-11-28 section B4 (notes `docs/evidence/preflight-b4-convergence-machinery-20261128.md`):
> new `scripts/masterpiece/test_anchor_invalidation.py`, run by gate [66]
> (floor 80), changes one bound source, control, evidence or clause file in a
> real git fixture and proves the active anchor is refused as historical,
> pre-change evidence is refused, and the real engineering graph restarts at
> ZERO (`BOOTSTRAP_LEDGER, ANCHOR_INVALIDATION`) instead of REPEAT-1; a
> state.json-only change does not invalidate (`Ran 6 tests` / `OK`; with the
> fingerprint check removed `FAILED (failures=8)`). Not proven: per-module
> invalidation from the TypeScript import graph (INV-VERIFY-077 stays PROCESS:
> the fingerprint covers the whole tracked tree, so any change invalidates
> every module, which is safe but not module-granular); a live re-anchor on
> the real `state.json` (no active anchor is current on this tree), which the
> canonical lifecycle run closes (ENG, after G8.2).

Gap list line for G8.3, new wording:

> - G8.3 (PARTIAL) — invalidation/restart is now executable (gate [66],
>   `test_anchor_invalidation.py`). Closer: ENG. Next: module-granular
>   invalidation from the TypeScript import graph (INV-VERIFY-077), then bind
>   a new anchor through the canonical lifecycle.

## G6.2 — every controlling check authoritative and revert-fail/restore-pass proven

### Before (re-measured on this tree)

- `node scripts/check-gate-mutation-proofs.mjs --selftest` →
  `PASS: INV-VERIFY-001 self-test — 8 cases …`; the real run →
  `PASS: INV-VERIFY-001 — 98 gates, 133 checker invocations, 53 mutation proofs run before the checkers they certify, no masked status`
  (the gap's figures, 129 / 51, are from an older dev).
- The gap's "78 invocations with no mutation proof" (129 − 51) mixed two
  units: 53 counts distinct selftest-capable scripts, 133 counts invocations.
  Measured directly, 28 of 133 invocations (26 scripts) run a checker that has
  no `--selftest`; the other 105 either run a selftest-capable checker or
  repeat one already proven earlier in the battery.

### Built

- `scripts/check-gate-mutation-proofs.mjs --list-unproven`: a read-only
  inventory of every checker invocation whose script has no `--selftest`
  (certifies nothing, exit 0), backed by an exported `unprovenInvocations`
  and a new self-test case that pins the inventory on the built-in fixture.
  `node scripts/check-gate-mutation-proofs.mjs --list-unproven` →
  `INVENTORY: INV-VERIFY-001 — 28 of 133 checker invocations (26 scripts) have no in-gate mutation proof (--selftest)`.
  The 28: gates [5] code-quality-subgates.py unbounded-queries, [7b]
  check-react-router-rsc-exposure.mjs, [9] portal-typecheck-ratchet.sh, [12]
  validate-mpesa-allowlist.sh (×2), [21] test-portal-vitest-discovery.mjs,
  [22] test-flutter-workflow-guards.sh, [29] check-portal-csp.mjs, [30]
  test-deploy-smoke-workflows.py, test-security-workflow-guards.py,
  test-schema-validation-guards.py, test-branch-graph-recurrence.py,
  test_brightpath_semgrep_rules.py, [41] check-masterpiece-lifecycle.mjs,
  build_blueprint_task_catalog.py --check, blueprint_reconciliation.py
  --structure, [45] scan-edge-unchecked-writes.mjs, [48] reachability.py
  --check, loop.py --self-test, loop.py status, [69]
  check-migration-order.mjs, [67] check-declared-paths-exist.py, [75]
  check-public-secret-prefix.mjs, [76] secret-canary-scan.mjs build, [77]
  check-supply-chain-exceptions.mjs, [78] check-override-consistency.mjs,
  [79] sbom.mjs all, [81] check-container-iac-scan.mjs.
- Self-test: `PASS: INV-VERIFY-001 self-test — 9 cases (… unproven inventory) behave`.
  Mutation (the `--selftest` filter in `unprovenInvocations` removed):
  `FAIL: INV-VERIFY-001 self-test (1 case(s))`, exit 1; restored → the 9-case
  PASS line again, exit 0.
- Revert-fail/restore-pass proofs for 6 of the 26 scripts (6 gates), recorded
  in `docs/evidence/preflight-b4-g62-revert-proofs-20261128.json`. Each broke
  the guarded control in the working tree, ran the gate command, restored the
  exact bytes (porcelain empty afterwards), and ran it again:

| Gate | Control broken | Reverted (exit 1) | Restored (exit 0) |
| --- | --- | --- | --- |
| [5] | new backend helper with a `findMany` and no top-level `take` | `FAIL: unbounded findMany queries (no top-level \`take\`)` | `PASS: 7850 backend files, 1636 findMany calls, zero unbounded` |
| [7b] | new portal file re-exporting `unstable_RSCHydratedRouter` | `FAIL: GHSA-qwww-vcr4-c8h2 is no longer non-applicable; remove the audit exception:` | `PASS: GHSA-qwww-vcr4-c8h2 applicability guard found no React Router RSC APIs or runtime dependencies (8198 source files scanned)` |
| [29] | `vercel.json` report-only CSP gains `'unsafe-inline'` in `script-src` | `FAIL: portal CSP: vercel.json Content-Security-Policy-Report-Only: script-src 'unsafe-inline': unsafe source` | `PASS: portal CSP is singular in vercel.json (rollout step 5), the target policy matches profile FIRST_SCHOOL_PORTAL_V1, and no other portal header layer exists` |
| [41] | `MASTERPIECE_WORKFLOW.md` loses the `### Stopping condition (INV-VERIFY-053, INV-VERIFY-056)` heading | `FAIL: masterpiece lifecycle contract: docs/architecture/MASTERPIECE_WORKFLOW.md omits required text: ### Stopping condition (INV-VERIFY-053, INV-VERIFY-056)` | `PASS: masterpiece lifecycle contract brightpath-masterpiece-lifecycle-v2 sha256=88a1ea72…` |
| [75] | new portal file reading `import.meta.env.VITE_B4_PROBE_SECRET_TOKEN` | `public-secret-prefix: FAIL VITE_B4_PROBE_SECRET_TOKEN in apps/portal/src/b4SecretPrefixProbe.ts` | `public-secret-prefix: PASS files=8220 names=40` |
| [78] | `backend/package.json` override `axios` set to `0.0.0-b4-mutation` | `override-consistency: FAIL axios: package.json=1.20.0 backend/package.json=0.0.0-b4-mutation` | `override-consistency: PASS overrides=102` |

Not attempted here: [69] and [67] read git objects only, so a working-tree
revert cannot reach them (each has its own mutation suite in the gate:
`check-migration-order.test.mjs` floor 20, `test_declared_paths_exist.py`
floor 14); [9], [12], [21], [22], [30], [45], [48], [76], [77], [79], [81]
remain without a recorded revert proof.

### Proposed evidence cell (G6.2 / 153) — PARTIAL

> 2026-11-28 section B4 (notes `docs/evidence/preflight-b4-convergence-machinery-20261128.md`):
> re-measured `PASS: INV-VERIFY-001 — 98 gates, 133 checker invocations, 53 mutation proofs …`.
> New `check-gate-mutation-proofs.mjs --list-unproven` names the per-control
> gap: `28 of 133 checker invocations (26 scripts) have no in-gate mutation proof (--selftest)`
> (self-test 9 cases; mutation-proven). Revert-fail/restore-pass proofs on
> `ef4c19816d` now cover 6 of those scripts (gates [5], [7b], [29], [41],
> [75], [78]; `docs/evidence/preflight-b4-g62-revert-proofs-20261128.json`).
> Still PARTIAL: 20 scripts (gates [9], [12], [21], [22], [30] ×5, [41] ×2, [45],
> [48] ×2, [67], [69], [76], [77], [79], [81]) have no recorded revert proof, the proofs
> are one-time observations rather than re-runnable selftests, and none is a
> source-bound canonical receipt. Closer: ENG.

Gap list line for G6.2, new wording:

> - G6.2 (PARTIAL) — 28 of 133 checker invocations (26 scripts) have no
>   `--selftest`; 6 now carry a recorded revert-fail/restore-pass proof.
>   Closer: ENG. Next: `node scripts/check-gate-mutation-proofs.mjs --list-unproven`,
>   then a `--selftest` (or a recorded revert proof) for each remaining script.
