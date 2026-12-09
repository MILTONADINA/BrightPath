# Security-agent bounded evidence — 2026-12-08

Task: roadmap item 53, Start-now 14-inventory/35. Source commit before this
worker's one commit: `744c0648c6eae4f773729a9765290713aed15eec`, branch
`feature/p100-security-agent-20261207` (`git rev-parse HEAD` and
`git branch --show-current`, exit 0).

This packet establishes a source-bound repository permission inventory and its
negative checker, not preflight closure, scanner admission, runtime isolation,
code convergence, release readiness or live production status. No lifecycle,
preflight/register row, shared integration file or ratchet was edited.

## Artifacts and review

- `docs/security/agent-runner-permissions.json`: exact SHA-256 bindings for 41
  source inputs, 28 Claude/Codex agent declarations, four MCP declarations and
  four reviewed runner boundaries. No secret values are included.
- `docs/security/AGENT_RUNNER_REVIEW.md`: tool/mount/outbound/custody review,
  already-existing runner safeguards, explicit residuals and owner checklist.
- `scripts/check-agent-runner-permissions.mjs` and
  `scripts/agent-runner-review-policy.mjs`: read-only inventory verifier, six
  enforcement groups and reviewed runner/MCP facts, not a launcher.
- `scripts/fixtures/agent-runner-malicious.json`: inert hostile configuration.
- `scripts/agent-runner-permissions.test.mjs`: positive inventory canary,
  malformed/duplicate/changed/new/symlinked source cases, hostile tools/MCP,
  home/root/socket mounts, wildcard egress and false trust/admission claims.
  Rehashed malicious source cases prevent treating checksum refresh as review.
  Write-only agents must not be misclassified as read-only without Bash.
- `docs/evidence/security-agent-20261208.commands.json`: command/exit/output
  ledger, with explicitly labelled verbatim excerpts for earlier session runs.
  Full terminal/tool history remains the controlling command audit.

The checker does not enumerate all software on the Mac or inspect global
agent/provider configuration. Passing the inventory preserves known unsafe or
unknown declarations as non-admission residuals. In particular, recording an MCP
as blocked pending review does not disable the existing MCP configuration.

## Test-first and mutation sequence

Initial command:

    node --test --test-concurrency=3 scripts/agent-runner-permissions.test.mjs

Before implementation it exited 1 with `ERR_MODULE_NOT_FOUND` for the absent
checker (`TEST_FIRST_EXIT=1`); this is an initial TDD failure, not an attack
pass. The implemented tests then passed. A subsequent write-only classification
counterexample was added before its fix and produced
`WRITE_ONLY_TEST_FIRST_EXIT=1` with `AssertionError [ERR_ASSERTION]: tools`. The
endpoint-token preservation counterexample likewise failed before its fix:
`LITERAL_TOKEN_TEST_FIRST_EXIT=1`, assertion `mcp`. The verifier now compares
the reviewed Codex declaration bytes without normalizing whitespace inside
tokens.

For each group below, its entry in `GUARDS` was replaced with `() => []`, only
the corresponding test was run, and the original entry was restored before the
next mutation. No assertion was removed or weakened.

Command template (the ledger preserves every literal command):

    node --test --test-concurrency=3 --test-name-pattern='^<group> guard' scripts/agent-runner-permissions.test.mjs

| Removed guard | Observed test outcome                    | Exit evidence                |
| ------------- | ---------------------------------------- | ---------------------------- |
| provenance    | 1 test, 1 failed, assertion `provenance` | `MUTATION_provenance_EXIT=1` |
| tools         | 1 test, 1 failed, assertion `tools`      | `MUTATION_tools_EXIT=1`      |
| mcp           | 1 test, 1 failed, assertion `mcp`        | `MUTATION_mcp_EXIT=1`        |
| mounts        | 1 test, 1 failed, assertion `mounts`     | `MUTATION_mounts_EXIT=1`     |
| outbound      | 1 test, 1 failed, assertion `outbound`   | `MUTATION_outbound_EXIT=1`   |
| boundary      | 1 test, 1 failed, assertion `boundary`   | `MUTATION_boundary_EXIT=1`   |

After restoration and the write-only fix, the complete new suite reported
`ℹ tests 11`, `ℹ pass 11`, `ℹ fail 0`, `ℹ skipped 0`, `RESTORED_TEST_EXIT=0`.
Its malicious-configuration CLI test asserts the actual child exit is 1 and all
five semantic error groups appear; it never executes fixture commands. This is
not a browser/provider/live-runner test.

## Other executed checks

| Command                                                                                                                                                    | Real result                                                                                                                                                 | Exit |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| `node scripts/check-agent-runner-permissions.mjs`                                                                                                          | `PASS: agent/runner inventory (41 sources, 28 agents, 4 MCP declarations, 4 runners)`; `REVIEW ONLY: no runtime, host or release authorization established` | 0    |
| `node --test --test-concurrency=3 scripts/agent-runner-permissions.test.mjs scripts/privileged-runner-rule.test.mjs scripts/local-actions-runner.test.mjs` | 80 tests passed, 0 failed/skipped; existing runner tests use local stubs                                                                                    | 0    |
| `npx prettier --write` on only changed code/config/review paths, before ESLint                                                                             | `PRETTIER_WRITE_EXIT=0`                                                                                                                                     | 0    |
| ESLint Node API with installed `@eslint/js` recommended and Node globals, only three changed scripts                                                       | `PASS: ESLint recommended (3 scripts, 0 errors, 0 warnings)`; `ESLINT_EXIT=0`                                                                               | 0    |
| `node --check` on the three scripts                                                                                                                        | `NODE_SYNTAX_EXIT=0`                                                                                                                                        | 0    |
| `node scripts/check-spec-traceability.mjs`                                                                                                                 | 413 clauses, 104 gates, 0 UNENFORCED; `SPEC_TRACEABILITY_EXIT=0`                                                                                            | 0    |
| `node scripts/check-tenancy-invariants.mjs`                                                                                                                | 537 findings within existing recorded/sanctioned/triaged identities; `TENANCY_EXIT=0` — not zero findings                                                   | 0    |
| `node scripts/check-openapi-breaking.mjs`                                                                                                                  | `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`; no exceptions added                                  | 0    |
| `node scripts/check-openapi-response-schemas.mjs`                                                                                                          | `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)` — not a zero-omission claim                                 | 0    |
| `node scripts/check-openapi-freshness.mjs`                                                                                                                 | `PASS: backend/openapi.json exactly matches a fresh deterministic export`; `OPENAPI_FRESHNESS_EXIT=0` (tracked background process, completed normally)      | 0    |

The exact six implementation/review input hashes are retained in the ledger's
`shasum -a 256 ...` result (`ARTIFACT_HASH_EXIT=0`). The inventory separately
retains all 41 reviewed source hashes. No generated contracts were changed. The
full backend suite, canonical receipt and full CI mirror were not run by this
worker; this packet cannot make a platform-wide green claim.

## Read-only host evidence and remaining authority

The `id -un`, `id -Gn`, `fdesetup status`, and scoped `stat` command exited 0:
`REVIEW_USER=milto`; group output includes `admin`; `FileVault is On.` The
repository was `drwxr-xr-x` and the three observed configs `-rw-r--r--`. This is
an observation, not proof of recovery-key custody or separate-user isolation. No
host account/FDE/ACL/custody action was performed.

Existing `docs/ops/LOCAL_ACTIONS_RUNNER.md:179-258` and the supervisor already
cover privileged hosted-only jobs, no host shares, ephemeral containers and
explicit Docker-socket/root-equivalent residuals. The new work inventories and
checks those boundaries instead of claiming they were missing or replacing them.
The checklist names inherited Bash/environment authority, unpinned Context7,
undeclared Supabase MCP project/tool restrictions, absolute Codex hook paths
outside this clone, shared VM resources/tokens and unverified outbound/host
reachability.

The allocator command
`python3 "/Users/milto/Library/Application Support/BrightPath/tools/workers/reserve-inv.py" SEC agent-runner-permission-inventory`
returned `INV-SEC-129` (exit 0). The review contains its normative draft.
Canonical clause registration, shared CI/Semgrep applicability/wiring and
fresh-context independent review are for the integrator. No shared gate,
operation catalogue, OpenAPI or client projection was edited. Actual host
FDE/user/custody changes and provider/settings approval remain class G owner
acts; staging/scanner/live-runtime proofs remain outside this bounded task.
