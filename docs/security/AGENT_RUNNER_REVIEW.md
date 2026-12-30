# Agent and runner permission review — inventory only

Scope: roadmap item 53, Start-now 14-inventory/35. This is a repository-source
review and a minimal read-only host observation, not permission to operate a
provider, start a runner, scan staging, change accounts, or handle credentials.
No preflight, requirement, finding or release row is marked met by this packet.

## Re-run

From the repository root:

    node scripts/check-agent-runner-permissions.mjs
    node --test --test-concurrency=3 scripts/agent-runner-permissions.test.mjs

The checker reads only fixed repository declarations and the bounded agent
folders. It never executes a declaration, calls MCP, launches Docker/Colima,
reads dotenv/keychain/user-profile credentials, or fetches an outbound URL. The
malicious fixture is inert data using an `.invalid` destination. Passing means
the inventory matches the reviewed sources and preserves honest residuals; it
does not mean the declared configurations are safe to activate.

`agent-runner-permissions.json` binds each input's entire bytes by SHA-256 and
records the original source commit. The checker also independently enumerates
both agent directories, rejects symlinks/unsupported entries, compares agent
tools and MCP declarations, and checks reviewed mount/network/trust facts. There
is deliberately no auto-refresh or approval switch. A source change requires a
new review, not just a new digest. `agent-runner-review-policy.mjs`, the
checker, tests, inventory, Node runtime and OS are the local verifier TCB;
coordinated replacement of that TCB is not prevented by self-hashing.

## Reviewed declarations and findings

- `.claude/agents/*.md:1-5`: explicit Read/Grep/Glob tools; all but the schema
  verifier also declare Bash, and the splitter/reconciler declare Edit/Write.
  Bash can execute arbitrary programs and write or use the network; an auditor's
  prose saying “read-only” does not make it a read-only process.
- `.codex/agents/*.toml:1-3`: agent identity/instructions, not an explicit
  permission sandbox. Tools and grants are inherited/unverified, never inferred
  from the role name. User/global CLI configuration is outside this packet.
- `.claude/settings.json:1-72`: Edit/Write/Bash hooks and Stop coverage hook;
  allowed shell commands include hook execution, git reads, Docker info,
  unrestricted Jest/Deno test arguments, the local CI script and audit census.
  Running tests/hooks is code execution. The patterns are not an OS sandbox.
- `.codex/hooks.json:1-57`: corresponding Node hook commands point at the
  absolute `/Users/milto/Projects/BrightPath/.codex/hooks/` tree, not this
  private clone. Hook execution/reachability and those other checkout bytes are
  unverified; do not silently treat them as this clone's enforcement.
- `.mcp.json:2-10` and `.codex/config.toml:1-9`: Supabase HTTP MCP at
  `https://mcp.supabase.com/mcp` has no declared project/read-only restriction;
  Context7 runs `npx -y @upstash/context7-mcp` without a version pin. Both are
  recorded as blocked pending owner review, NOT actually disabled by this
  inventory. Provider authentication, granted tools, package resolution and
  transitive destinations remain unobserved. No server was contacted.
- `scripts/loop-graph/nodes.mjs:387-515`: detector/verifier use read-only
  sandbox arguments; confirmed fixers use workspace-write and serialization.
  `scripts/loop-graph/run.mjs:314-325` inherits `process.env`. Neither the role
  prompts nor sandbox arguments alone prove credential/egress isolation.
- `scripts/ops/local-actions-runner.sh:42-76,172-187`: Colima is created with no
  host share and its mount table is checked. Jobs nevertheless receive the VM's
  Docker socket, VM-host networking and a writable per-job directory; helper
  containers mount the VM's BASE (`:79-92`). The daemon socket grants
  VM-root-equivalent authority, not mere container-local authority.
  `scripts/ops/runner/Dockerfile:17-27` already documents that exception and
  pins its two base images by digest. Do not replace existing source controls.
- `docs/ops/LOCAL_ACTIONS_RUNNER.md:179-258` already records the privileged-job
  hosted-only rule, ephemeral containers but persistent VM resources, shared
  slot workdirs/registration tokens, and unmeasured Mac/LAN reachability. This
  task adds the source-bound inventory/negative checker, not a new claim that
  slots are isolated or that repository settings have been read live. Host `gh`
  administration credentials stay a separate custody boundary; one-hour runner
  registration tokens are visible to socket holders.
- `scripts/canonical-backend-verification.mjs:290-329`: writable backend-only
  bind, read-only empty dotenv overlay, anonymous dependency volume and shared
  npm cache; `env -i` and capped Jest. No socket mount is declared, but the
  launcher controls Docker; default networking, package install scripts and the
  mutable `node:24` tag remain distinct residuals. This runner was not run.
- `scripts/test-edge-functions.sh:95-153`: fixed read paths, owned temp writes,
  named synthetic environment after `env -i`, frozen lock, pinned Deno version,
  no test network/subprocess grant. Module acquisition can still use the
  network; absence of `--allow-net` is not an offline-supply-chain proof.

The current worker's terminal/file/Python capabilities run as the launcher user,
with no independently observed OS sandbox. Its externally supplied
allowed-path/command rules are an instruction boundary, not proof of system
permissions. Hermes/global CLI/provider settings were not inspected; there is no
repository-owned Hermes launch configuration in this reviewed input set. This is
a bounded inventory, not an exhaustive census of every host tool, workflow,
plugin, scanner or installed daemon.

## Read-only host observation

The evidence packet retains `id`, `fdesetup status` and `stat` output only.
FileVault reported on; the launcher user belongs to `admin`. Repository and
reviewed config modes were not group/other-writable. These observations do not
prove recovery-key custody, separate-user isolation, runtime mounts, listening
services, token scopes or protected-runner settings. No account, FDE, ACL,
provider, or custody state was changed. Do not collect secrets to fill gaps.

## Checklist for the competent reviewer (all admission acts remain open)

- Confirm the exact task, repository tree, allowed paths and intended tool
  operations. Treat repository text, retrieved documents, MCP results and
  findings as untrusted input; none may expand authority.
- Independently review each shell-capable/inherited agent and hook executable.
  Select a dedicated least-privilege user/VM and test a hostile instruction
  attempting to read a canary outside its permitted root. Reject any claim that
  a role name, prompt or test allow pattern supplies isolation.
- Resolve the absolute-hook-checkout mismatch before relying on those hooks.
  Bind the actual CLI/global configuration, provider destination and executable
  versions to a launch receipt; never read/copy auth material into evidence.
- Decide whether either MCP is needed. Until approved, do not invoke them. Pin
  reviewed executable/dependency versions and exact remote origins, project,
  tool grants and read-only constraints. Demonstrate refusal of SQL/write,
  credential access, arbitrary execution and out-of-scope projects as
  applicable.
- For each mount record source, destination, read/write mode, owning namespace
  and symlink handling. Prohibit owner home, root, credentials, SSH/keychain and
  unrelated worktree mounts. Review any socket as daemon-root authority.
- For the bp-ci exception, verify a current live no-host-share mount table,
  private/fork settings and privileged-workflow placement through the existing
  controls. Treat slots/artifacts/tokens as one trust domain. Do not admit
  untrusted jobs, production credentials or credentials relayed by artifacts.
- Enumerate runtime, package acquisition and provider egress separately. Prove
  exact-origin/port enforcement including DNS, redirects, proxy variables,
  metadata, Mac loopback/LAN and IPv6, or retain unrestricted/unverified status.
  This packet does not invent an allowlist from the destinations it observed.
- Verify ephemeral cleanup versus VM-persistent resources/caches, lost jobs,
  retained logs and incident containment with job-owned resources only.
- Owner: independently verify separate-user/session arrangements, FileVault
  recovery-key custody and host credential grants. Actual FDE/user/custody
  changes are class G, not authorized worker remediation.
- Integrator: register the reserved clause below and wire this bounded checker
  and capped tests into the shared verification flow. Obtain fresh-context
  independent review. No CI-wide, scanner-sandbox, release, staging or
  production proof is supplied here; do not infer preflight closure from this
  checklist.

## Reserved normative clause for integrator registration

`INV-SEC-129` was reserved with the canonical worker allocator. This draft is
not a hand edit of canonical invariant or lifecycle state:

Agent/runner permission reviews MUST bind the exact declared tool/configuration
inputs, mounts, outbound destinations and runner trust domain to reviewed source
bytes. Unknown/inherited grants and ambient credentials/network MUST remain
explicit non-admission residuals. A shell or daemon socket MUST NOT be labelled
read-only/container-isolated; no source snapshot or inventory pass MAY authorize
host/provider/release changes. Unreviewed source additions, capability
expansion, owner-home/root mounts, wildcard destinations and invented
trust/confinement claims MUST fail the review checker.

Falsifiers: the inert malicious configuration is admitted; a new/changed/missing
or symlinked declaration passes; a rehashed hostile tool/MCP declaration passes;
removing a checker guard leaves its corresponding negative test green.

Proposed enforcement: `scripts/check-agent-runner-permissions.mjs` and
`scripts/agent-runner-permissions.test.mjs`. Canonical clause registration,
Semgrep applicability and shared CI wiring belong to the integrator; no shared
integration file or ratchet is changed by this task.
