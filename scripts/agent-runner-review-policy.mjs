// Proposed INV-SEC-129. Reviewed facts, not a launcher or a runtime allowlist.
export const RUNNERS = [
  {
    id: 'local-actions',
    sources: [
      'scripts/ops/local-actions-runner.sh',
      'scripts/ops/runner/Dockerfile',
      'docs/ops/LOCAL_ACTIONS_RUNNER.md',
    ],
    tools: ['docker', 'colima', 'gh', 'job-shell'],
    mounts: [
      { source: 'bp-ci-vm:/var/run/docker.sock', target: '/var/run/docker.sock', access: 'rw' },
      { source: 'bp-ci-vm:${jobdir}', target: '${jobdir}', access: 'rw' },
      { source: 'bp-ci-vm:${BASE}', target: '${BASE}', access: 'rw' },
    ],
    outbound: {
      mode: 'unrestricted-vm-host-network',
      destinations: [
        'https://github.com/MILTONADINA/BrightPath',
        'https://api.github.com',
        'job-selected-network',
      ],
      enforcement:
        'no destination allowlist; --network host is the VM network, not Mac loopback isolation',
    },
    boundary: {
      hostShares: 'none-required-by-supervisor; live-mount-table-unobserved',
      productionCredentials: 'forbidden; repository-settings-unobserved',
      untrustedJobs: 'forbidden; private-repository-settings-unobserved',
      slotIsolation: 'none-against-docker-socket; root-equivalent-inside-shared-vm',
      custody:
        'host-gh-admin-credential; one-hour-registration-token-exposed-to-sibling-socket-holders',
    },
    residuals: [
      'vm-root-and-sibling-artifact-tampering',
      'registration-token-theft',
      'mac-lan-reachability-unmeasured',
      'job-created-vm-resources-persist',
    ],
    decision: 'review-only',
  },
  {
    id: 'loop-graph',
    sources: [
      'scripts/loop-graph/nodes.mjs',
      'scripts/loop-graph/run.mjs',
      'scripts/loop-graph/README.md',
    ],
    tools: ['codex exec', 'gate-subprocesses'],
    mounts: [
      { source: 'checkout', target: 'repoRoot', access: 'workspace-write-for-confirmed-fixers' },
    ],
    outbound: {
      mode: 'inherited-unverified',
      destinations: ['cli-provider-selected-at-launch', 'inherited-mcp-and-gate-network'],
      enforcement:
        'read-only/workspace-write sandbox arguments are not an independently proved egress boundary',
    },
    boundary: {
      hostShares: 'host-checkout; no-vm-boundary-declared',
      productionCredentials: 'forbidden; process.env-inherited',
      untrustedJobs: 'forbidden; findings-and-repository-text-are-untrusted-input',
      slotIsolation: 'fixers-serialized; no-process-security-isolation-proved',
      custody: 'launcher-user-and-cli-provider-auth-unobserved',
    },
    residuals: [
      'ambient-environment-inheritance',
      'prompt-injection',
      'cli-global-configuration-unreviewed',
    ],
    decision: 'review-only',
  },
  {
    id: 'canonical-backend',
    sources: ['scripts/canonical-backend-verification.mjs'],
    tools: ['docker', 'npm ci', 'prisma generate', 'jest --maxWorkers=2'],
    mounts: [
      { source: 'checkout/backend', target: '/app', access: 'rw' },
      { source: 'owned-empty-profile', target: '/app/.env', access: 'ro' },
      { source: 'anonymous-volume', target: '/app/node_modules', access: 'rw' },
      { source: 'named-volume:bp_npmcache', target: '/root/.npm', access: 'rw' },
    ],
    outbound: {
      mode: 'docker-default-network',
      destinations: ['npm-registry-and-install-selected-destinations'],
      enforcement:
        'env -i clears application environment; it does not restrict network or install scripts',
    },
    boundary: {
      hostShares: 'backend-only-bind; docker-daemon-authority-is-launcher-owned',
      productionCredentials: 'forbidden; application-env-cleared-and-dotenv-masked',
      untrustedJobs: 'forbidden; package-lifecycle-code-is-executable',
      slotIsolation: 'anonymous-dependencies; shared-npm-cache-and-backend-bind-remain',
      custody: 'launcher-docker-access; node:24-tag-not-digest-pinned',
    },
    residuals: [
      'mutable-node-image-tag',
      'writable-backend-bind',
      'shared-npm-cache',
      'unrestricted-install-egress',
    ],
    decision: 'review-only',
  },
  {
    id: 'edge-tests',
    sources: ['scripts/test-edge-functions.sh', '.deno-version'],
    tools: ['deno test --frozen --no-prompt --node-modules-dir=none'],
    mounts: [
      { source: 'runner-allowed_reads', target: 'deno-read-allowlist', access: 'ro' },
      { source: 'owned-test_tmp', target: 'deno-write-allowlist', access: 'rw' },
    ],
    outbound: {
      mode: 'no-test-net-permission; module-fetch-separate',
      destinations: ['locked-module-resolution'],
      enforcement:
        'no --allow-net or --allow-run; Deno module acquisition is not covered by test net permission',
    },
    boundary: {
      hostShares: 'explicit-source-read-list-and-owned-temp-only',
      productionCredentials: 'forbidden; env -i and named-synthetic-test-env',
      untrustedJobs: 'forbidden; frozen-lock-does-not-prove-package-safety',
      slotIsolation: 'owned-cache-and-temp; no-container-boundary-claimed',
      custody: 'launcher-deno-binary-and-os-are-trusted',
    },
    residuals: ['module-fetch-egress-unmeasured', 'no-check-type-resolution-residual'],
    decision: 'review-only',
  },
];

export const MCP = ['.mcp.json', '.codex/config.toml'].map((source) => ({
  source,
  name: 'context7',
  type: 'stdio',
  command: 'npx',
  args: ['-y', '@upstash/context7-mcp@4.9.6'],
  decision: 'blocked-pending-owner-review',
  risk: 'version-pinned-package-executes-as-launcher-user; transitive-egress-not-declared',
}));

// Exact reviewed event/matcher/command bindings, independent of source digests.
export const HOOKS = {
  hooks: {
    PreToolUse: [
      {
        matcher: 'Edit|Write',
        hooks: [
          { type: 'command', command: 'node ./.codex/hooks/god-files-guard.mjs' },
          { type: 'command', command: 'node ./.codex/hooks/guard-invariants.mjs' },
        ],
      },
      {
        matcher: 'Bash',
        hooks: [{ type: 'command', command: 'node ./.codex/hooks/guard-dangerous-bash.mjs' }],
      },
    ],
    PostToolUse: [
      {
        matcher: 'Edit|Write',
        hooks: [
          { type: 'command', command: 'node ./.codex/hooks/lint-on-edit.mjs' },
          { type: 'command', command: 'node ./.codex/hooks/openapi-staleness.mjs' },
          { type: 'command', command: 'node ./.codex/hooks/module-spec-runner.mjs', timeout: 45 },
        ],
      },
    ],
    Stop: [{ hooks: [{ type: 'command', command: 'node ./.codex/hooks/coverage-floor.mjs' }] }],
  },
};
