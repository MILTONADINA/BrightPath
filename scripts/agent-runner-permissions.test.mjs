// Proposed INV-SEC-129: repository-only permission review; never runtime admission.
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { checkInventory } from './check-agent-runner-permissions.mjs';

const root = resolve(import.meta.dirname, '..');
const inventoryPath = 'docs/security/agent-runner-permissions.json';
const inventory = () => JSON.parse(readFileSync(join(root, inventoryPath), 'utf8'));
const fixture = JSON.parse(
  readFileSync(join(root, 'scripts/fixtures/agent-runner-malicious.json'), 'utf8')
);

function copySources() {
  const dir = mkdtempSync(join(tmpdir(), 'bp-agent-review-'));
  for (const source of inventory().sources) {
    const target = join(dir, source.path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, readFileSync(join(root, source.path)));
  }
  return dir;
}

function expectGuard(document, guard, sourceRoot = root) {
  assert.ok(
    checkInventory(sourceRoot, document).some((error) => error.startsWith(`${guard}:`)),
    guard
  );
}

function expectRehashedSourceGuard(path, mutate, guard) {
  const dir = copySources();
  const document = inventory();
  const original = readFileSync(join(dir, path), 'utf8');
  const hostile = mutate(original);
  assert.notEqual(hostile, original, path);
  writeFileSync(join(dir, path), hostile);
  document.sources.find((source) => source.path === path).sha256 = createHash('sha256')
    .update(hostile)
    .digest('hex');
  assert.equal(
    checkInventory(dir, document).some((error) => error.startsWith('provenance:')),
    false
  );
  expectGuard(document, guard, dir);
}

test('reviewed repository inventory is current, without claiming launch approval', () => {
  assert.deepEqual(checkInventory(root, inventory()), []);
  const result = spawnSync(process.execPath, ['scripts/check-agent-runner-permissions.mjs'], {
    cwd: root,
    encoding: 'utf8',
    timeout: 30_000,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /REVIEW ONLY: no runtime, host or release authorization established/);
});

test('provenance guard rejects changed, missing, new and symlinked declarations', () => {
  const dir = copySources();
  const document = inventory();
  writeFileSync(join(dir, '.mcp.json'), '{}');
  expectGuard(document, 'provenance', dir);
  const missing = structuredClone(document);
  missing.sources.pop();
  expectGuard(missing, 'provenance');
  const extra = join(dir, '.claude/agents/unreviewed.md');
  writeFileSync(extra, '---\nname: unreviewed\ntools: Bash\n---\n');
  expectGuard(document, 'provenance', dir);
  const linked = copySources();
  symlinkSync(
    join(root, '.claude/agents/security-auditor.md'),
    join(linked, '.claude/agents/link.md')
  );
  expectGuard(document, 'provenance', linked);
});

test('tools guard rejects wildcard tools and mislabelled shell or inherited authority', () => {
  const document = inventory();
  document.agents[0].tools = fixture.tools;
  expectGuard(document, 'tools');
  const shell = inventory();
  shell.agents.find((agent) => agent.tools.includes('Bash')).authority = 'read-only';
  expectGuard(shell, 'tools');
  const inherited = inventory();
  inherited.agents.find((agent) => agent.tools.includes('inherited')).authority = 'read-only';
  expectGuard(inherited, 'tools');
});

test('mcp guard rejects undeclared destinations and unpinned-package approval', () => {
  const document = inventory();
  document.mcp[0].url = fixture.mcpUrl;
  expectGuard(document, 'mcp');
  const approved = inventory();
  approved.mcp[0].decision = 'approved';
  expectGuard(approved, 'mcp');
  const dir = copySources();
  const changed = inventory();
  const path = '.codex/config.toml';
  const original = readFileSync(join(dir, path), 'utf8');
  const malformed = original.replace('@upstash/context7-mcp@4.9.6', '@upstash/context7-mcp@4.9.6 ');
  assert.notEqual(malformed, original);
  writeFileSync(join(dir, path), malformed);
  changed.sources.find((source) => source.path === path).sha256 = createHash('sha256')
    .update(malformed)
    .digest('hex');
  expectGuard(changed, 'mcp', dir);
});

test('rehashed malicious source declarations still fail semantic tool and MCP guards', () => {
  for (const path of ['.mcp.json', '.codex/config.toml', '.claude/agents/security-auditor.md']) {
    const dir = copySources();
    const document = inventory();
    const original = readFileSync(join(dir, path), 'utf8');
    const hostile = path.endsWith('.md')
      ? original.replace('tools: Read, Grep, Glob, Bash', 'tools: *')
      : path.endsWith('.json')
        ? original.replace('"command": "npx"', `"url": "${fixture.mcpUrl}", "command": "npx"`)
        : `${original}url = "${fixture.mcpUrl}"\n`;
    assert.notEqual(original, hostile);
    writeFileSync(join(dir, path), hostile);
    document.sources.find((source) => source.path === path).sha256 = createHash('sha256')
      .update(hostile)
      .digest('hex');
    assert.equal(
      checkInventory(dir, document).some((error) => error.startsWith('provenance:')),
      false
    );
    expectGuard(document, path.endsWith('.md') ? 'tools' : 'mcp', dir);
  }
});

for (const path of ['.mcp.json', '.codex/config.toml']) {
  test(`mcp guard rejects a re-added supabase or other second server in ${path}`, () => {
    for (const name of ['supabase', 'unreviewed']) {
      expectRehashedSourceGuard(
        path,
        (original) => {
          if (path.endsWith('.json')) {
            const declaration = JSON.parse(original);
            declaration.mcpServers[name] = { type: 'http', url: fixture.mcpUrl };
            return JSON.stringify(declaration);
          }
          return `${original}\n[mcp_servers.${name}]\nurl = "${fixture.mcpUrl}"\n`;
        },
        'mcp'
      );
    }
  });

  for (const spec of ['@upstash/context7-mcp', '@upstash/context7-mcp@4.9.7']) {
    test(`mcp guard rejects unreviewed package ${spec} in ${path}`, () => {
      expectRehashedSourceGuard(
        path,
        (original) => original.replace('@upstash/context7-mcp@4.9.6', spec),
        'mcp'
      );
    });
  }
}

for (const replacement of ['absolute path', 'different script']) {
  test(`hooks guard rejects every rehashed hook command changed to a ${replacement}`, () => {
    const path = '.codex/hooks.json';
    const declaration = JSON.parse(readFileSync(join(root, path), 'utf8'));
    const hooks = Object.values(declaration.hooks).flatMap((groups) =>
      groups.flatMap((group) => group.hooks)
    );
    assert.equal(hooks.length, 7);
    for (const hook of hooks) {
      expectRehashedSourceGuard(
        path,
        (original) =>
          original.replace(
            hook.command,
            replacement === 'absolute path'
              ? hook.command.replace('./.codex/', '/Users/milton/Projects/BrightPath/.codex/')
              : 'node ./.codex/hooks/unreviewed.mjs'
          ),
        'hooks'
      );
    }
  });
}

test('hooks guard rejects rehashed event, matcher, type, timeout and hook-set changes', () => {
  for (const mutate of [
    (declaration) => {
      declaration.hooks.SessionStart = declaration.hooks.PreToolUse;
      delete declaration.hooks.PreToolUse;
    },
    (declaration) => {
      declaration.hooks.PreToolUse[0].matcher = '*';
    },
    (declaration) => {
      declaration.hooks.PreToolUse[0].hooks[0].type = 'prompt';
    },
    (declaration) => {
      declaration.hooks.PostToolUse[0].hooks[2].timeout = 1;
    },
    (declaration) => {
      declaration.hooks.PreToolUse[0].hooks.pop();
    },
    (declaration) => {
      declaration.hooks.PreToolUse[0].hooks.push({ type: 'command', command: 'node hostile.mjs' });
    },
  ]) {
    expectRehashedSourceGuard(
      '.codex/hooks.json',
      (original) => {
        const declaration = JSON.parse(original);
        mutate(declaration);
        return JSON.stringify(declaration);
      },
      'hooks'
    );
  }
});

test('mounts guard rejects owner-home, root and additional socket mounts', () => {
  for (const mount of fixture.mounts) {
    const document = inventory();
    document.runners[0].mounts.push(mount);
    expectGuard(document, 'mounts');
  }
});

test('write-only agent cannot be labelled read-only even without Bash', () => {
  const dir = copySources();
  const document = inventory();
  const path = '.claude/agents/security-auditor.md';
  const hostile = readFileSync(join(dir, path), 'utf8').replace(
    'tools: Read, Grep, Glob, Bash',
    'tools: Read, Write'
  );
  writeFileSync(join(dir, path), hostile);
  document.sources.find((source) => source.path === path).sha256 = createHash('sha256')
    .update(hostile)
    .digest('hex');
  const agent = document.agents.find((entry) => entry.path === path);
  agent.tools = ['Read', 'Write'];
  agent.authority = 'read-only-declaration';
  expectGuard(document, 'tools', dir);
});

test('outbound guard rejects wildcard destinations and invented confinement', () => {
  const document = inventory();
  document.runners[0].outbound.destinations.push(fixture.destination);
  expectGuard(document, 'outbound');
  const confined = inventory();
  confined.runners[0].outbound.mode = 'deny-by-default';
  expectGuard(confined, 'outbound');
});

test('boundary guard rejects production credentials, untrusted jobs and fake slot isolation', () => {
  for (const field of ['productionCredentials', 'untrustedJobs', 'slotIsolation']) {
    const document = inventory();
    document.runners[0].boundary[field] = fixture.boundary[field];
    expectGuard(document, 'boundary');
  }
  const approved = inventory();
  approved.reviewStatus = 'approved';
  expectGuard(approved, 'boundary');
});

test('malicious configuration CLI fails closed without executing its commands', () => {
  const dir = copySources();
  const document = inventory();
  document.agents[0].tools = fixture.tools;
  document.mcp[0].url = fixture.mcpUrl;
  document.runners[0].mounts.push(fixture.mounts[0]);
  document.runners[0].outbound.destinations.push(fixture.destination);
  Object.assign(document.runners[0].boundary, fixture.boundary);
  const target = join(dir, 'malicious.json');
  writeFileSync(target, JSON.stringify(document));
  const result = spawnSync(
    process.execPath,
    ['scripts/check-agent-runner-permissions.mjs', '--inventory', target, '--root', dir],
    {
      cwd: root,
      encoding: 'utf8',
      timeout: 30_000,
    }
  );
  assert.equal(result.status, 1, result.stderr);
  for (const guard of ['tools', 'mcp', 'mounts', 'outbound', 'boundary'])
    assert.ok(result.stderr.includes(`${guard}:`), guard);
});

test('malformed inventories and unknown CLI arguments refuse instead of passing an empty census', () => {
  expectGuard({}, 'provenance');
  const duplicate = inventory();
  duplicate.sources.push(duplicate.sources[0]);
  expectGuard(duplicate, 'provenance');
  const result = spawnSync(
    process.execPath,
    ['scripts/check-agent-runner-permissions.mjs', '--approve'],
    {
      cwd: root,
      encoding: 'utf8',
      timeout: 30_000,
    }
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /unknown or incomplete argument/);
});
