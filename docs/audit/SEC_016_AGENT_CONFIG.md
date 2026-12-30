# SEC-016: tracked agent configuration

Scope: repository configuration only, not deployment, live service verification,
or a dev-branch integration receipt. Clause: INV-SEC-127.

## Defect and correction

The baseline `.mcp.json:3-9` configured `https://mcp.supabase.com/mcp` and
`npx -y @upstash/context7-mcp`. The sibling `.codex/config.toml:1-9` granted the
same hosted database access and unpinned fetch. Both adapters now omit Supabase
and retain the documentation tool as `@upstash/context7-mcp@4.9.6`.

The tracked-file sweep used the CTO's `git ls-files` selector and inspected
every matching file, including Codex agents/hooks and Cursor rules. The
executable configuration checker parses tracked JSON, TOML and YAML in all named
adapters and matching `mcp*` files at any depth, rather than only `.mcp.json`.
Instruction prose is not executable tool configuration. `.claude/settings.json`
and `.claude/settings.local.json` remain owner-controlled and excluded. The
tracked `.claude/settings.json:67` entry `"Bash(npx jest:*)"` is a local command
permission, not an MCP server or configured fetched tool; no matching prohibited
MCP entry was found there. The local settings file was not tracked by this
checkout.

## Retirement impact

The removed tool is deliberately unavailable before launch. In particular,
`docs/audit/VERIFICATION.md` check S5's Supabase advisor command cannot be run
through these tracked adapters. The instructions in
`.codex/agents/backend-db-auditor.toml:25-27` and
`.codex/agents/rls-migration-reviewer.toml:48-52` also refer to
orchestrator/live advisor access. They do not authorize a replacement
connection: live advisor verification remains owner-gated, with an approved
target and separate access required. Local schema/migration review and offline
repository checks remain available. No configured MCP service is invoked by this
change or its tests.

## Pin provenance and integrity limit

The read-only command
`npm view @upstash/context7-mcp@4.9.6 version engines bin dist.integrity --json --registry=https://registry.npmjs.org`
returned version `4.9.6`, Node `>=20.18.1`, executable `dist/index.js`, and:

    sha512-ysmEissbL7OGuWEU1pfV2sqiPueRmW3d2kKZOc1kN0bD1WlEMMdX2sXN9NR5sGeuHk+EhOvVknbOJ5fmj4rHQg==

`npx --help` exposes package/version selection but no expected-integrity option.
The digest above records registry provenance, not an enforced per-invocation
integrity pin or a transitive dependency lock. No unsupported configuration
field or fabricated integrity enforcement was added. The retained tool itself
was not started to check metadata.

The checker reuses the existing manifest overrides and installed, locked
`smol-toml`/`js-yaml` parsers. Missing parsers fail the gate; there is no
network bootstrap or permissive fallback.

## Executable evidence

The existing gate `[8]` already runs
`node scripts/check-direct-db-calls.mjs --selftest` and the production check.
Its self-test now runs `scripts/agent-tool-config.test.mjs` serially. Fixtures
are isolated local Git indexes: hostile configuration is actually tracked and
submitted to the same CLI boundary used by the gate. No fixture tool executes.
The checker conservatively rejects all non-loopback MCP endpoints, including
custom domains, to prevent a renamed database proxy from bypassing the rule.
Local-only executables and exact-pinned documentation tools are preservation
cases.

Before the gate extension, the original attack test failed with `0 !== 1`: the
old gate reported only clean client source while accepting hostile tracked agent
configuration. Before the adapter correction, the extended gate rejected both
real adapters with exact-version and hosted-database diagnostics.

Re-run the self-test and production check together:

    node scripts/check-direct-db-calls.mjs --selftest
    node scripts/check-direct-db-calls.mjs

Mutation verification must disable the hosted-endpoint predicate and pin
predicate separately, observe failing self-tests for each, restore each guard,
and rerun the unmodified checks. Test output and exit statuses are retained in
the worker command log; this document is not itself a passing gate receipt.

## Independent-verifier R3 regressions

The verifier's five probes are named `R3` tests in
`scripts/agent-tool-config.test.mjs`. Each submits tracked hostile configuration
to the existing CLI, not a replacement validator. The initial run reproduced all
five accepted attacks (`# fail 5`, exit 1); the command log retains the raw RED,
corrected GREEN, individually disabled-guard mutation, and restored GREEN runs.
This document is not a substitute for those outputs.

- Gemini `httpUrl` uses the same endpoint policy as `url`, `serverUrl` and
  `endpoint`; both hosted Supabase and renamed remote services are negative
  cases, and literal loopback remains a preservation case.
- Shell wrappers are inspected by interpreter identity, including absolute paths
  and `env` wrappers, not only by a fetcher-name regex in their payload. Only
  static single-command `-c` forms are admitted. A restricted tokenizer resolves
  ordinary quotes and quote concatenation; escapes, expansion, composition,
  redirection and unbalanced quotes fail closed. No shell or fetched executable
  is started. Static pinned and local-only shell commands remain preservation
  cases.
- MCP stdio command arguments, including `--url=...`, undergo the same remote
  endpoint check regardless of the bridge's name or package pin. A pinned
  `mcp-remote` invocation therefore cannot restore hosted database access;
  URL-parser-normalized scheme forms are checked too, and literal loopback
  bridges remain admitted.
- YAML traversal records visits per object and MCP authorization context. Shared
  aliases and recursive graphs cannot hide an endpoint after a template visit.
  Tests cover ordinary aliases, same-context cycles, context-changing cycles and
  local-only recursive configuration.
- `--no-install` no longer short-circuits option validation. Contradictory
  fetch-enabling flags, package selectors and unknown options are rejected;
  npm's options after positional arguments are checked until an explicit `--`.
  Plain local-tool invocations, including an explicit `--`, remain admitted.

The serial self-test budget is ten minutes because the expanded isolated-Git
fixture suite exceeded the former three-minute budget on the shared worker. The
existing minimum test floor is unchanged; no assertion is removed or weakened.
These are repository-only checks, not production or integration approval. An
unsafe change is contained by the existing gate's rejection; recovery is to
remove the remote authority or restore an exact pin/direct local-only command,
not to bypass the gate.

## Repeatable continuation proof

The continuation retained the existing R3 fixes and assertions from
`bd1662ed01`. To replay the original verifier failures and each disabled-guard
mutation without changing the working guard, run:

    node scripts/run-agent-tool-config-mutations.mjs --baseline dee350e85e

The optional baseline is an explicit commit identifier, read with `git show`; it
does not move the branch or index. The runner copies the checker, existing CLI
boundary and unchanged regression assertions into disposable fixtures, changing
only their repository/import paths. Each mutation changes one guard in a copy.
Fixtures are removed in `finally`; configured tools never execute. All test
processes run with `--test-concurrency=1`.

The replay requires all five original probes to fail against the pre-fix
baseline, all five corrected probes to pass, each individually disabled guard to
produce its original `0 !== 1` rejection assertion, and all five restored probes
to pass. Missing or duplicate summaries, unexpected exit statuses, timeouts,
cancellations, skipped tests and TODOs fail the runner. Raw TAP and the actual
child exit status are printed before each phase result. An `EXPECTED-RED` line
is a successful mutation proof, not a passing regression suite. This session
reproduced:

    EXPECTED-RED: pre-fix baseline dee350e85e; exit=1; tests=5; failures=5
    GREEN: R3 restored guards; exit=0; tests=5; failures=0

Omit `--baseline` to exercise the current guard mutations without a historical
Git object. The complete ordinary self-test and production check above remain
required separately; this focused replay neither replaces them nor changes their
floors or assertions.

## Independent-verifier R5 regressions

The R6 containment requirement below supersedes R5's historical acceptance of
absolute executables outside the checked repository. In-repository paths retain
the same structured-argv, pinning and hosted-endpoint assertions.

The five `R5` tests exercise the same tracked-configuration CLI boundary for
INV-SEC-127. The test-first run against `b9e907ffef` produced `# fail 5` and
`R5_TESTS_BEFORE_FIX exit=1`; the corrected focused run produced `# pass 5`,
`# fail 0` and `R5_TESTS_AFTER_FIX exit=0`. Raw output remains in the worker
command log; this document is not a gate receipt.

- Runner discovery validates global options before locating `npm exec`, its
  `npm x` alias, or `pnpm`/`yarn dlx`. Recognized boolean options retain their
  pin/local-only semantics across the subcommand boundary. Directory options
  (`npm --prefix`, `pnpm --dir`/`-C`, `yarn --cwd`) consume exactly their own
  value, including long `--option=value` forms. Unsupported global options and
  missing directory values fail closed rather than hiding a fetch command.
- Structured executable-plus-args configuration keeps the executable path
  intact. Windows drive paths are not interpreted as URI schemes or shell
  escaping; shell `-c` payloads and legacy command strings still use the
  restricted static tokenizer. Preservation cases cover exact-pinned Windows
  `npx.cmd` paths and paths containing spaces. Unpinned packages and hosted
  bridge endpoints remain forbidden through those same paths. These are
  validator probes only, not Windows launch tests.
- MCP `url`, `httpUrl`, `serverUrl` and `endpoint` values must be strings.
  Numbers, booleans, nulls, arrays and objects cannot be counted as clean
  transports. JSON, TOML and YAML malformed-type probes accompany loopback
  string preservation cases. This is fail-closed schema validation, not proof of
  successful remote access.

Replay the R5 baseline and both rounds' guard mutations without editing the
working guard:

    node scripts/run-agent-tool-config-mutations.mjs --r5-baseline b9e907ffef

The R5 baseline must reproduce four `0 !== 1` hostile-input assertions and one
`1 !== 0` executable-path preservation assertion. Each of the five R5 mutations
must reproduce its corresponding assertion with exit 1; the restored R5 suite
must then pass with exit 0. The existing R3 mutation checks remain required and
unchanged in strength. The ordinary full self-test and production check above
are still required separately. No baseline, floor or assertion is weakened, and
no deployment or branch-integration claim follows from these local checks.

## Independent-verifier R6 launcher grammar and containment

INV-SEC-127 now specifies a per-runner allowlist, including subcommand position,
option ownership and exact complete versions. Unknown bare launchers (including
`bunx` and `corepack`), unsupported subcommands/options, inline interpreter
evaluation and package-selector forms without a command fail with
`unsupported launcher form`. Package selectors do not authorize an unpinned
additional package, and local-only flags do not authorize fetch-enabling
overrides. Shell and `env` wrappers recurse into the same allowlist.

Local executables, interpreter scripts, configured `cwd` and runner directory
options must remain in the checked repository. The check resolves path
components before consuming `..`, so symlink/parent traversal cannot disappear
during lexical normalization. Missing in-repository leaves remain inspectable
without executing them; escaping and dangling symlinks fail closed. Foreign
absolute paths that cannot be proven contained fail closed too. Known
interpreter/runner identities retain these checks with Windows `.cmd` and `.exe`
suffixes; a contained interpreter cannot point at an outside script.

The real `.codex/hooks.json` had seven interpreter scripts hard-coded to another
checkout. Their commands now use the corresponding repository-relative script
paths; no hook is removed. The production gate checks these commands along with
the rest of its tracked corpus.

MCP launcher commands are validated as non-empty strings, with optional
string-array args, before invocation inspection. Endpoint-only loopback
transports remain allowed. Missing/null/non-string commands, malformed server
maps and args without commands cannot silently bypass inspection. VS Code-style
`servers` maps receive the same schema and endpoint checks. Complete version
syntax rejects empty dot-separated prerelease/build identifiers and leading
zeros in numeric prerelease identifiers while retaining valid prerelease/build
pins.

The six named `R6` tests were added before the implementation change. The
test-first run produced `# fail 6` and `R6_TESTS_BEFORE_FIX exit=1`. Additional
test-first cases reproduced package-selector-without-command, local-only runner
path escape and symlink/parent traversal gaps before their corrections. Replay
the reviewed baseline, all R3/R5 mutations and all seven R6 mutations (including
the interpreter `.exe` containment mutation) with:

    node scripts/run-agent-tool-config-mutations.mjs --r6-baseline 19474e7cbc

Each mutation must produce exit 1 from its rejection/preservation assertion, not
a parser/import crash; the restored suite must produce exit 0 with no skipped,
cancelled or TODO tests. The runner mutates disposable copies only. Its old
round-specific mutation anchors follow the new parser without dropping any
previous mutation proof. An expected-red mutant is not a passing test suite.

The R5 assertion changes are deliberate secure replacements, not exceptions:
`scripts/agent-tool-config.test.mjs`'s `R5 direct-executable-path` test formerly
expected external Windows and `/opt/Local Tools/npx` executable paths to pass.
It now expects those same external paths to reject with a containment finding;
the original successful structured-path/pin/remote-endpoint assertions are
retained on corresponding repository-relative paths. Its final Windows
`npm.cmd`, `env` and local executable preservation fixtures are likewise
repository-relative rather than external absolute paths. Exact assertion lines
are identified in the worker's final report.

The verifier's root-configuration ESLint error is addressed with an explicit
Node.js gate/proof configuration using the existing installed backend lint
dependencies, without suppressions or new packages. Format changed JavaScript
and JSON before linting, then run:

    node backend/node_modules/eslint/bin/eslint.js --config scripts/agent-tool-eslint.config.mjs --max-warnings=0 scripts/agent-tool-config.mjs scripts/agent-tool-config.test.mjs scripts/run-agent-tool-config-mutations.mjs scripts/agent-tool-eslint.config.mjs

The ordinary full self-test and production gate remain required separately.
Commands, raw TAP and exit statuses in the worker log are the executable
evidence; this document does not establish integration or production approval.
