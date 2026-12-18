VERDICT: ACCEPT — the root scripts/deploy ESLint gate [15c] (INV-STRUCT-012) is correctly scoped, fails closed and is mutation-proven, and every source edit in the range is behaviour-preserving or a proven fix; four sibling batch-80 branches must be re-linted when they are integrated after it.

Reviewed: `feature/b80-cloud-eslint-scripts-20261217` @ 9ed9baa2f, BASE 3cb2ce2e9d (ancestor: `git merge-base --is-ancestor` exit 0), 2 commits, 82 files, +495/-372. Every hunk was read.

## Findings

1. note: `eslint.config.mjs:19-80`: every block is limited to `scripts/**` and `deploy/**`, `scripts/vendor/**` is ignored, ESM uses `globals.nodeBuiltin` (no `require`/`__dirname`), `.cjs` gets `globals.node`, and `noInlineConfig: true` gives inline directives no effect. backend, apps/portal and apps/marketing each have their own `eslint.config.*` and `packages/shared` lints through the portal binary, so none of them loads this file. Only `no-control-regex` is narrowed, and the config gives a written reason. No suppression was added anywhere in the range (grep over `+` lines for eslint-disable/ts-ignore/as any/|| true/.skip/.only/continue-on-error: matches only the spec text, config comment and test fixture).
2. note: `scripts/check-grant-before-rls.mjs:670-705`: `baselineProblems` now refuses a JSON ceiling above the in-code `BASELINE_CEILING` (0). This makes the ratchet stricter, not weaker. The live run still passes: `node scripts/check-grant-before-rls.mjs` → `PASS: 734 migrations replayed; ... 0 gated by tenant identity alone (0 baselined, ceiling pinned)`.
3. note: `scripts/shrink-only-ratchet.mjs:156-194`: `atomicReplace` no longer throws from `finally`. The primary error and a cleanup error are now reported together in an AggregateError, and a cleanup failure after a successful rename is still fatal. Success-path semantics are unchanged (an ENOENT unlink after the rename is ignored, as before).
4. note: `scripts/count-tables.js:1`: `require` is replaced by `import` because the root is `"type": "module"`. This is a real fix: at BASE the script dies with a ReferenceError.
5. note: the other source edits are mechanical. They are: removed unused imports, bindings and dead functions (`scan-capped-result-completeness.mjs` −162 lines of uncalled helpers, `check-migration-rls.mjs` `TENANT_RESOLVERS`/`AUTHORITY_FNS`/`MEMBERSHIP_SUBQUERY`/`canAssembleCreateTable`, `scan-unapplied-schema-deps.mjs` `memberValue`, `check-runtime-errors.js` `ERROR_PATTERNS`, `cto-*-scan*.js` write-only `totalWeight`); `catch (error)` → `catch`; regex rewrites that give the same language (`^  ` → `^ {2}`, `[?\[\]]` → `[?[\]]`, `['\"]` → `['"]`, `[...\/...]` → `[.../...]`); and `check-migration-rls.mjs:2145`, where `\.` in a template literal already printed `.`, so the message is byte-identical. no-unused-vars passing over the whole tree means no removed name was still referenced. `check-mutation-score.mjs:347` replaces an unused rest-destructure with a copy plus `delete`, which is equivalent.
6. note: `docs/security/agent-runner-permissions.json`: the refreshed `sourceCommit`/sha256 for `scripts/loop-graph/run.mjs` is consistent: `node scripts/check-agent-runner-permissions.mjs` exit 0 (`REVIEW ONLY: no runtime, host or release authorization established`) and `node --test scripts/agent-runner-permissions.test.mjs` exit 0 (`# fail 0`, 20 tests).
7. note: `pnpm-lock.yaml`: besides the 3 new root devDependencies (eslint 9.39.5, @eslint/js 9.39.5, globals 16.5.0, the same versions backend/portal already use), it adds one unrelated metadata line, `deprecated: Use @opentelemetry/sdk-trace package` on `@opentelemetry/sdk-trace-base@2.12.0`. This is harmless resolver churn, and the frozen install passes.
8. should-fix at batch integration, not in this branch: once gate [15c] exists, new or changed scripts on sibling branches must lint clean. With this branch's config, linting only each sibling's added/modified `scripts|deploy` JS (merge-base with BASE → sibling tip) fails on:
   - `feature/b80-ci-mirror-runnable-20261217`: `scripts/ci/runner-image-gate-tools.test.mjs:191` no-regex-spaces
   - `feature/b80-cloud-deps-2-20261217`: `scripts/check-override-runtime-compat.mjs:45,61,75` no-regex-spaces (this branch fixes the same lines, so expect a textual conflict)
   - `feature/b80-cloud-hosted-jobs-20261217`: `scripts/check-governance-bootstrap-source.test.mjs:150` no-useless-escape (a file this branch also edits)
   - `feature/b80-practice-rehearsal-fixes-20261217` (and its verdict branch): `deploy/selfhost/tests/practice-runbook-commands.test.mjs:24` no-useless-escape
   Whichever of these merges after this branch turns [15c] red until it is fixed. Clean: preflight-a/-b, cloud2-row-contradiction-gate, communication-rows, dep-advisories, manifest-admission, release-receipts.
9. note (merge conflicts, not defects): `scripts/ci-local-gates.sh` and `PLATFORM_INVARIANTS_SPEC.md` are touched by most b80 branches. `agent-runner-permissions.json` is also touched by ci-mirror-runnable and cloud-hosted-jobs, so its sourceCommit/hash needs a refresh after the integration merge. `package.json`/`pnpm-lock.yaml` are also touched by cloud-deps-2 and dep-advisories.

## Commands (run in a worktree of 9ed9baa2f; exit codes read directly)

- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` → exit 0, `Done in 1m 2.2s`
- `pnpm exec eslint scripts deploy --max-warnings=0` → exit 0 (no output)
- `node --test scripts/lint-node-scripts-gate.test.mjs` → exit 0, `# tests 5 # pass 5` (the gate floor is 5, which matches)
- `node --test scripts/count-tables.test.mjs` → exit 0, `# tests 1 # pass 1` (the floor is 1, which matches)
- `node --test scripts/check-grant-before-rls.test.mjs` → exit 0, `# tests 19 # fail 0`
- `node --test scripts/shrink-only-ratchet.test.mjs` → exit 0, `# tests 17 # fail 0` (BASE: 16)
- `bash -n scripts/ci-local-gates.sh` → exit 0. Both new `node_test_floor` lines are each followed by their own `[ $? -ne 0 ] && fail=1`.
- `node scripts/check-spec-traceability.mjs` → exit 0, `PASS`
- 70 test files that name a changed file (`grep -rlF <basename>` over scripts/*.test.mjs and deploy/selfhost/tests), plus the changed tests: all exit 0 except:
  - `deploy/selfhost/tests/image-pins.test.mjs` and `scripts/edge-control-plane-rows.test.mjs`: 1 failure each, identical at BASE (pre-existing)
  - `scripts/unzipper-reachability.test.mjs`: `spawnSync semgrep ENOENT`, identical at BASE (environment)
  - `scripts/masterpiece/run-round.test.mjs`: timeout 300 (exit 124) on both branch and BASE (environment)
  Four other files failed only while a parallel BASE run was going. Rerun alone, they pass: ratchet-bootstrap-proposals 5/5, runtime-toolchain 19/19, script-tests-registered 12/12, supabase-target-guard 13/13.

## Own mutation proofs (saved copy → mutate → test → copy back → `cmp` identical → test)

| Mutation | Test | Mutated | Restored |
|---|---|---|---|
| config `globals.nodeBuiltin` → `globals.node` | lint-node-scripts-gate | exit 1 (`# fail 1`) | exit 0 |
| config `noInlineConfig: true` → `false` | lint-node-scripts-gate | exit 1 (`# fail 1`) | exit 0 |
| config `'no-undef': 'error'` → `'off'` | lint-node-scripts-gate | exit 1 (`# fail 3`) | exit 0 |
| delete `fail=1` from the [15c] failure branch in ci-local-gates.sh | lint-node-scripts-gate | exit 1 (`# fail 1`) | exit 0 |
| check-grant-before-rls `if (ceiling > codeCeiling)` → `if (false)` | check-grant-before-rls.test | exit 1 (`# fail 2`) | exit 0 |
| shrink-only-ratchet AggregateError → `throw cleanupError` (old masking) | shrink-only-ratchet.test | exit 1 (`# fail 1`) | exit 0 |
| count-tables.js back to `require('fs')` | count-tables.test | exit 1 (`# fail 1`) | exit 0 |

An equivalent mutant (`throw error` → `throw cleanupError ?? error`) survives, as expected, because that path is only reached when cleanupError is null.

## Collisions

- `INV-STRUCT-012`: not present on `origin/feature/first-school-integration-20261215` or on any other of the 17 `origin/feature/b80-*` branches.
- Gate `[15c]`: not used on any of them.
- Root `eslint.config.mjs`: not added by any other branch.

## Not run in this environment

- backend typecheck and OpenAPI checks: no backend, controller or DTO files changed.
- the full `scripts/ci-local-gates.sh`: needs Docker, Flutter and semgrep.
- `scripts/masterpiece/run-round.test.mjs`: times out at BASE as well.
- semgrep-based tests: semgrep is not installed.
