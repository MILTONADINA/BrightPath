#!/usr/bin/env node
// Proposed INV-SEC-129. Source-bound, fail-closed permission INVENTORY only.
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { RUNNERS, MCP, HOOKS } from './agent-runner-review-policy.mjs';

const BASE = [
  '.claude/settings.json',
  '.codex/config.toml',
  '.codex/hooks.json',
  '.mcp.json',
  'scripts/ops/local-actions-runner.sh',
  'scripts/ops/runner/Dockerfile',
  'scripts/ops/runner/job-started.sh',
  'docs/ops/LOCAL_ACTIONS_RUNNER.md',
  'scripts/loop-graph/nodes.mjs',
  'scripts/loop-graph/run.mjs',
  'scripts/loop-graph/README.md',
  'scripts/canonical-backend-verification.mjs',
  'scripts/test-edge-functions.sh',
  '.deno-version',
];
const AGENT_DIRS = ['.claude/agents', '.codex/agents'];
const equal = isDeepStrictEqual;
const sha256 = (text) => createHash('sha256').update(text).digest('hex');

function regularSource(root, name) {
  const parts = name.split('/');
  for (let index = 1; index <= parts.length; index += 1) {
    const stat = lstatSync(join(root, ...parts.slice(0, index)));
    if (stat.isSymbolicLink()) throw new Error(`symlink source refused: ${name}`);
    if (index === parts.length && (!stat.isFile() || stat.size > 256 * 1024)) {
      throw new Error(`not a bounded regular source: ${name}`);
    }
  }
  return readFileSync(join(root, name), 'utf8');
}

export function collectSources(root) {
  const names = [...BASE];
  for (const dir of AGENT_DIRS) {
    if (lstatSync(join(root, dir)).isSymbolicLink())
      throw new Error(`symlink source directory: ${dir}`);
    const entries = readdirSync(join(root, dir), { withFileTypes: true });
    if (entries.length === 0) throw new Error(`empty agent directory: ${dir}`);
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith(dir.startsWith('.claude') ? '.md' : '.toml')) {
        throw new Error(`unreviewed agent declaration: ${dir}/${entry.name}`);
      }
      names.push(`${dir}/${entry.name}`);
    }
  }
  return Object.fromEntries(names.sort().map((name) => [name, regularSource(root, name)]));
}

export function agentFacts(sources) {
  return Object.entries(sources)
    .filter(([name]) => AGENT_DIRS.some((dir) => name.startsWith(`${dir}/`)))
    .map(([path, text]) => {
      const claude = path.startsWith('.claude');
      const name = claude ? /^name: (.+)$/m.exec(text)?.[1] : /^name = "([^"]+)"$/m.exec(text)?.[1];
      const tools = claude
        ? /^tools: (.+)$/m
            .exec(text)?.[1]
            .split(',')
            .map((tool) => tool.trim())
        : ['inherited'];
      if (!name || !tools?.length) throw new Error(`unparseable agent declaration: ${path}`);
      return {
        path,
        name,
        tools,
        authority: tools.includes('inherited')
          ? 'inherited-unverified'
          : tools.includes('Bash')
            ? 'shell-capable'
            : tools.some((tool) => ['Edit', 'Write'].includes(tool))
              ? 'write-capable'
              : 'read-only-declaration',
        decision: 'review-only',
      };
    });
}

function checkProvenance(document, sources) {
  const expected = Object.entries(sources).map(([path, text]) => ({ path, sha256: sha256(text) }));
  return document.schemaVersion === 1 &&
    /^[a-f0-9]{40}$/.test(document.sourceCommit ?? '') &&
    equal(document.sources, expected)
    ? []
    : [
        'provenance: missing, duplicate, changed or unreviewed declaration (exact path set and SHA-256 required)',
      ];
}

function checkTools(document, sources) {
  const allowed = new Set(['Read', 'Grep', 'Glob', 'Bash', 'Edit', 'Write', 'inherited']);
  const valid =
    Array.isArray(document.agents) &&
    document.agents.every(
      (agent) => Array.isArray(agent.tools) && agent.tools.every((tool) => allowed.has(tool))
    );
  return valid && equal(document.agents, agentFacts(sources))
    ? []
    : ['tools: tools or shell/inherited authority differ from reviewed agent declarations'];
}

function checkMcp(document, sources) {
  const declared = JSON.parse(sources['.mcp.json']).mcpServers;
  const expected = {
    context7: { command: 'npx', args: ['-y', '@upstash/context7-mcp@4.9.6'] },
  };
  // Exact reviewed declaration bytes: whitespace inside a token is not syntax to normalize.
  const codex = sources['.codex/config.toml'];
  const reviewed = `[mcp_servers.context7]
command = "npx"
args = [
    "-y",
    "@upstash/context7-mcp@4.9.6",
]
`;
  return equal(document.mcp, MCP) && equal(declared, expected) && codex === reviewed
    ? []
    : ['mcp: unreviewed tool server, destination, executable, arguments or approval'];
}

function checkHooks(_document, sources) {
  return equal(JSON.parse(sources['.codex/hooks.json']), HOOKS)
    ? []
    : ['hooks: unreviewed hook event, matcher, command, script or timeout'];
}

function runnerField(document, field) {
  return document.runners?.map((runner) => ({ id: runner.id, [field]: runner[field] }));
}
const expectedField = (field) =>
  RUNNERS.map((runner) => ({ id: runner.id, [field]: runner[field] }));

function checkMounts(document) {
  return equal(runnerField(document, 'mounts'), expectedField('mounts'))
    ? []
    : ['mounts: unreviewed host path, access mode, daemon socket or mount destination'];
}

function checkOutbound(document) {
  return equal(runnerField(document, 'outbound'), expectedField('outbound'))
    ? []
    : ['outbound: unreviewed destination or unsupported network-confinement claim'];
}

function checkBoundary(document) {
  const fields = ['boundary', 'sources', 'tools', 'residuals', 'decision'];
  const reviewOnly = document.reviewStatus === 'inventory-only-not-authorization';
  return reviewOnly &&
    fields.every((field) => equal(runnerField(document, field), expectedField(field)))
    ? []
    : [
        'boundary: credentials, untrusted jobs, VM/slot trust, residuals or review-only status changed',
      ];
}

const GUARDS = {
  provenance: checkProvenance,
  tools: checkTools,
  mcp: checkMcp,
  hooks: checkHooks,
  mounts: checkMounts,
  outbound: checkOutbound,
  boundary: checkBoundary,
};
export function checkInventory(root, document) {
  let sources;
  try {
    sources = collectSources(root);
  } catch (error) {
    return [`provenance: ${error.message}`];
  }
  const errors = [];
  for (const [name, guard] of Object.entries(GUARDS)) {
    try {
      errors.push(...guard(document, sources));
    } catch {
      errors.push(`${name}: malformed or missing review data`);
    }
  }
  return errors;
}

function main(args) {
  let root = resolve(import.meta.dirname, '..');
  let inventory = 'docs/security/agent-runner-permissions.json';
  for (let index = 0; index < args.length; index += 2) {
    if (!['--root', '--inventory'].includes(args[index]) || !args[index + 1])
      throw new Error('unknown or incomplete argument');
    if (args[index] === '--root') root = resolve(args[index + 1]);
    else inventory = args[index + 1];
  }
  const target = resolve(root, inventory);
  // The supplied inventory is data only. It is never executed or used to choose source paths.
  const document = JSON.parse(readFileSync(target, 'utf8'));
  const errors = checkInventory(root, document);
  if (errors.length) throw new Error(errors.join('\n'));
  console.log(
    `PASS: agent/runner inventory (${document.sources.length} sources, ${document.agents.length} agents, ${document.mcp.length} MCP declarations, ${document.runners.length} runners)`
  );
  console.log('REVIEW ONLY: no runtime, host or release authorization established');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`FAIL: ${error.message}`);
    process.exitCode = 1;
  }
}
