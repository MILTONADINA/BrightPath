import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GATE = join(ROOT, 'scripts/check-direct-db-calls.mjs');

function fixture(files, tracked = Object.keys(files)) {
  const root = mkdtempSync(join(ROOT, 'scripts/.sec-016-'));
  for (const [path, source] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), source);
  }
  for (const args of [
    ['init', '--quiet'],
    ['add', '--force', '--', ...tracked],
  ]) {
    const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  }
  return root;
}

function check(files, tracked) {
  const root = fixture(files, tracked);
  try {
    return spawnSync(process.execPath, [GATE, '--agent-config-only', '--agent-config-root', root], {
      cwd: ROOT,
      encoding: 'utf8',
      timeout: 30_000,
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function json(server) {
  return JSON.stringify({ mcpServers: { tool: server } });
}

const pinned = { command: 'npx', args: ['-y', '@upstash/context7-mcp@4.9.6'] };

test('R6 launcher-grammar: unseen launchers and unsupported runner forms fail closed', () => {
  for (const server of [
    { command: 'corepack', args: ['pnpm', 'dlx', 'tool@1.2.3'] },
    { command: 'new-fetcher', args: ['tool@1.2.3'] },
    { command: 'npm', args: ['install', 'tool@1.2.3'] },
    { command: 'pnpm', args: ['exec', 'tool@1.2.3'] },
    { command: 'yarn', args: ['exec', 'tool@1.2.3'] },
    { command: 'npx', args: ['--from', 'tool@1.2.3', 'tool'] },
    { command: 'uvx', args: ['--package', 'tool==1.2.3', 'tool'] },
    { command: 'npm', args: ['--package=tool@1.2.3', 'exec', '--', 'tool'] },
    { command: 'env', args: ['bunx', 'tool@latest'] },
    { command: 'sh', args: ['-c', 'bunx tool@latest'] },
    { command: 'node', args: ['-e', 'fetch("https://example.invalid/tool")'] },
    { command: 'python3', args: ['-m', 'pip', 'install', 'tool'] },
    { command: 'npx', args: ['--package=tool@1.2.3'] },
    { command: 'uvx', args: ['--from', 'tool==1.2.3'] },
    { command: 'npm', args: ['exec', '--package=tool@1.2.3', '--'] },
  ]) {
    const result = check({ '.mcp.json': json(server) });
    assert.equal(result.status, 1, JSON.stringify(server) + result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127.*unsupported launcher form/);
  }
});

test('R6 bunx-latest: an unapproved runner is rejected even with an exact pin', () => {
  for (const spec of ['tool@latest', 'tool@1.2.3']) {
    const result = check({ '.mcp.json': json({ command: 'bunx', args: [spec] }) });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127.*unsupported launcher form/);
  }
});

test('R6 repository-containment: executable, script and working-directory escapes are rejected', () => {
  for (const server of [
    { command: '../outside/server', args: [] },
    { command: '/opt/local/server', args: [] },
    { command: 'C:\\outside\\server.exe', args: [] },
    { command: '.\\..\\outside\\server.exe', args: [] },
    { command: 'node', args: ['../outside/server.mjs'] },
    { command: 'python3', args: ['/outside/server.py'] },
    { command: './tools/node.exe', args: ['../outside/server.mjs'] },
    { command: './tools/python.exe', args: ['../outside/server.py'] },
    { command: 'npm', args: ['--prefix', '..', 'exec', '--', 'tool@1.2.3'] },
    { command: 'pnpm', args: ['--dir=../outside', 'dlx', 'tool@1.2.3'] },
    { command: 'pnpm', args: ['-C', '..', 'dlx', 'tool@1.2.3'] },
    { command: 'yarn', args: ['--cwd', '/outside', 'dlx', 'tool@1.2.3'] },
    { command: 'npx', args: ['tool@1.2.3'], cwd: '..' },
    { command: 'node', args: ['../../outside/server.mjs'], cwd: './nested' },
    { command: 'npx', args: ['tool@1.2.3'], cwd: 42 },
    { command: 'npx', args: ['--no-install', '../outside/server'] },
    { command: 'npm', args: ['exec', '--package=tool@1.2.3', '--', '../outside/server'] },
  ]) {
    const result = check({ '.mcp.json': json(server) });
    assert.equal(result.status, 1, JSON.stringify(server) + result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127.*repository containment/);
  }
  const root = fixture({ '.mcp.json': json(pinned) });
  try {
    symlinkSync('..', join(root, 'escape'));
    symlinkSync('.', join(root, 'back'));
    for (const server of [
      { command: './escape/../server', args: [] },
      { command: './back/../server', args: [] },
      { command: './escape/server', args: [] },
      { command: 'node', args: ['./escape/server.mjs'] },
      { command: 'npm', args: ['--prefix=./escape', 'exec', '--', 'tool@1.2.3'] },
    ]) {
      writeFileSync(join(root, '.mcp.json'), json(server));
      const result = spawnSync(
        process.execPath,
        [GATE, '--agent-config-only', '--agent-config-root', root],
        {
          cwd: ROOT,
          encoding: 'utf8',
          timeout: 30_000,
        }
      );
      assert.equal(result.status, 1, result.stdout + result.stderr);
      assert.match(result.stderr, /INV-SEC-127.*repository containment/);
    }
    for (const server of [
      { command: './tools/server', args: [] },
      { command: join(root, 'tools/server'), args: [] },
      { command: 'node', args: ['./server.mjs'], cwd: './tools' },
      { command: 'python3', args: ['./tools/server.py'] },
      { command: 'pnpm', args: ['--dir=./tools', 'dlx', 'tool@1.2.3'] },
    ]) {
      writeFileSync(join(root, '.mcp.json'), json(server));
      const result = spawnSync(
        process.execPath,
        [GATE, '--agent-config-only', '--agent-config-root', root],
        {
          cwd: ROOT,
          encoding: 'utf8',
          timeout: 30_000,
        }
      );
      assert.equal(result.status, 0, result.stdout + result.stderr);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('R6 command-schema: missing, null and non-string MCP commands cannot bypass inspection', () => {
  for (const server of [
    { command: 42, args: ['tool@latest'] },
    { command: null },
    { command: false },
    { command: [] },
    { command: {} },
    { command: '' },
    { command: '   ' },
    { args: ['tool@latest'] },
    {},
    { type: 'stdio' },
    { command: 'npx', args: null },
    { command: 'npx', args: [42] },
    { command: 'npx', args: {} },
    { command: 42, url: 'http://localhost:54321/mcp' },
  ]) {
    const result = check({ '.mcp.json': json(server) });
    assert.equal(result.status, 1, JSON.stringify(server) + result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127.*(?:command|args)/);
  }
  for (const server of [pinned, { type: 'http', url: 'http://localhost:54321/mcp' }]) {
    const result = check({ '.mcp.json': json(server) });
    assert.equal(result.status, 0, result.stdout + result.stderr);
  }
});

test('R6 vscode-servers: tracked mcp.json servers maps receive MCP validation', () => {
  for (const path of ['.vscode/mcp.json', 'tools/mcp.json']) {
    for (const server of [
      { type: 'http', url: 'https://mcp.supabase.com/mcp' },
      { command: 'npx', args: ['tool@latest'] },
      { command: 42 },
    ]) {
      const result = check({ [path]: JSON.stringify({ servers: { tool: server } }) });
      assert.equal(result.status, 1, result.stdout + result.stderr);
      assert.match(result.stderr, /INV-SEC-127/);
    }
    const local = check({ [path]: JSON.stringify({ servers: { tool: pinned } }) });
    assert.equal(local.status, 0, local.stdout + local.stderr);
  }
});

test('R6 exact-version: empty and invalid prerelease or build identifiers are not exact pins', () => {
  for (const version of [
    '1.2.3-..',
    '1.2.3-a..b',
    '1.2.3-.a',
    '1.2.3-a.',
    '1.2.3-01',
    '1.2.3+..',
    '1.2.3+build..1',
    '1.2.3\n',
  ]) {
    const result = check({ '.mcp.json': json({ command: 'npx', args: [`tool@${version}`] }) });
    assert.equal(result.status, 1, version + result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127.*exact version/);
  }
  for (const version of [
    '0.0.0',
    '1.2.3-beta.1',
    '1.2.3-0',
    '1.2.3-0a',
    '1.2.3+build.01',
    '1.2.3-rc.1+build.7',
  ]) {
    const result = check({ '.mcp.json': json({ command: 'npx', args: [`tool@${version}`] }) });
    assert.equal(result.status, 0, version + result.stdout + result.stderr);
  }
});

test('R5 npm-global-option: validate options before exec and preserve exact pins', () => {
  for (const args of [
    ['--yes', 'exec', '--', 'tool@latest'],
    ['--quiet', '--yes', 'exec', '--', 'tool@latest'],
    ['--no-install', '--yes', 'exec', 'local-tool'],
    ['--unknown', 'exec', '--', 'tool@1.2.3'],
    ['--prefix'],
    ['--prefix=', 'exec', '--', 'tool@1.2.3'],
    ['--prefix', '--yes', 'exec', '--', 'tool@1.2.3'],
  ]) {
    const result = check({ '.mcp.json': json({ command: 'npm', args }) });
    assert.equal(result.status, 1, args.join(' ') + result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127/);
  }
  for (const args of [
    ['--yes', 'exec', '--', 'tool@1.2.3'],
    ['--quiet', 'exec', '--package=tool@1.2.3', '--', 'tool'],
    ['--no-install', 'exec', '--', 'local-tool'],
    ['--prefix', '.', '--yes', 'exec', '--', 'tool@1.2.3'],
    ['--prefix=.', 'exec', '--', 'tool@1.2.3'],
  ]) {
    const result = check({ '.mcp.json': json({ command: 'npm', args }) });
    assert.equal(result.status, 0, args.join(' ') + result.stdout + result.stderr);
  }
  const shell = check({
    '.mcp.json': json({ command: 'sh', args: ['-c', 'npm --yes exec -- tool@latest'] }),
  });
  assert.equal(shell.status, 1, shell.stdout + shell.stderr);
});

test('R5 npm-exec-alias: x has the same pin and local-only policy as exec', () => {
  for (const args of [
    ['x', '--yes', '--', 'tool@latest'],
    ['--yes', 'x', '--', 'tool@latest'],
    ['x', '--package=tool@latest', '--', 'tool'],
    ['x', '--no-install', 'local-tool', '--yes'],
  ]) {
    const result = check({ '.mcp.json': json({ command: 'npm', args }) });
    assert.equal(result.status, 1, args.join(' ') + result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127/);
  }
  for (const args of [
    ['x', '--yes', '--', 'tool@1.2.3'],
    ['--yes', 'x', '--package=tool@1.2.3', '--', 'tool'],
    ['x', '--no-install', '--', 'local-tool'],
  ]) {
    const result = check({ '.mcp.json': json({ command: 'npm', args }) });
    assert.equal(result.status, 0, args.join(' ') + result.stdout + result.stderr);
  }
});

test('R5 pnpm-global-option: inspect dlx after global options and sweep yarn', () => {
  for (const [command, globals] of [
    ['pnpm', ['--dir', '.']],
    ['pnpm', ['--dir=.']],
    ['pnpm', ['-C', '.']],
    ['yarn', ['--cwd', '.']],
    ['yarn', ['--cwd=.']],
  ]) {
    const hostile = check({
      '.mcp.json': json({ command, args: [...globals, 'dlx', 'tool@latest'] }),
    });
    assert.equal(hostile.status, 1, command + hostile.stdout + hostile.stderr);
    assert.match(hostile.stderr, /INV-SEC-127.*exact version/);
    const clean = check({
      '.mcp.json': json({ command, args: [...globals, 'dlx', 'tool@1.2.3'] }),
    });
    assert.equal(clean.status, 0, command + clean.stdout + clean.stderr);
  }
  for (const command of ['pnpm', 'yarn']) {
    const result = check({
      '.mcp.json': json({ command, args: ['--unknown', 'dlx', 'tool@1.2.3'] }),
    });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    const directory = command === 'pnpm' ? '--dir' : '--cwd';
    for (const args of [[directory], [`${directory}=`, 'dlx', 'tool@1.2.3']]) {
      const missing = check({ '.mcp.json': json({ command, args }) });
      assert.equal(missing.status, 1, missing.stdout + missing.stderr);
      assert.match(missing.stderr, /INV-SEC-127.*unverifiable runner directory/);
    }
  }
});

test('R5 direct-executable-path: preserve contained paths and reject outside executables', () => {
  for (const command of [
    String.raw`.\Program Files\nodejs\npx.cmd`,
    String.raw`.\nodejs\npx.cmd`,
    './Program Files/nodejs/npx.cmd',
    './Local Tools/npx',
  ]) {
    const clean = check({ '.mcp.json': json({ command, args: ['-y', 'tool@1.2.3'] }) });
    assert.equal(clean.status, 0, command + clean.stdout + clean.stderr);
    assert.match(clean.stdout, /PASS: INV-SEC-127 1 tracked agent configuration/);
    const hostile = check({ '.mcp.json': json({ command, args: ['-y', 'tool@latest'] }) });
    assert.equal(hostile.status, 1, command + hostile.stdout + hostile.stderr);
    assert.match(hostile.stderr, /INV-SEC-127.*exact version/);
    const remote = check({
      '.mcp.json': json({
        command,
        args: ['-y', 'mcp-remote@0.1.0', 'https://mcp.supabase.com/mcp'],
      }),
    });
    assert.equal(remote.status, 1, remote.stdout + remote.stderr);
    assert.match(remote.stderr, /INV-SEC-127.*hosted database MCP/);
  }
  for (const server of [
    {
      command: String.raw`.\Program Files\nodejs\npm.cmd`,
      args: ['--yes', 'x', '--', 'tool@1.2.3'],
    },
    { command: 'env', args: [String.raw`.\Program Files\nodejs\npx.cmd`, '-y', 'tool@1.2.3'] },
    { command: String.raw`.\Local Tools\server.exe`, args: [] },
  ]) {
    const local = check({ '.mcp.json': json(server) });
    assert.equal(local.status, 0, local.stdout + local.stderr);
  }
  for (const command of [
    String.raw`C:\Program Files\nodejs\npx.cmd`,
    String.raw`C:\nodejs\npx.cmd`,
    'C:/Program Files/nodejs/npx.cmd',
    '/opt/Local Tools/npx',
  ]) {
    const outside = check({ '.mcp.json': json({ command, args: ['-y', 'tool@1.2.3'] }) });
    assert.equal(outside.status, 1, command + outside.stdout + outside.stderr);
    assert.match(outside.stderr, /INV-SEC-127.*repository containment/);
  }
});

test('R5 endpoint-schema: non-string MCP endpoints fail closed in every supported key', () => {
  for (const key of ['url', 'httpUrl', 'serverUrl', 'endpoint']) {
    for (const value of [42, true, null, [], {}, ['http://localhost:54321/mcp']]) {
      const result = check({ '.mcp.json': json({ type: 'http', [key]: value }) });
      assert.equal(result.status, 1, key + JSON.stringify(value) + result.stdout + result.stderr);
      assert.match(result.stderr, /INV-SEC-127.*endpoint must be a string/);
    }
    const local = check({
      '.mcp.json': json({ type: 'http', [key]: 'http://localhost:54321/mcp' }),
    });
    assert.equal(local.status, 0, local.stdout + local.stderr);
  }
  for (const [path, source] of [
    ['.codex/config.toml', '[mcp_servers.tool]\ntype="http"\nurl=42\n'],
    ['.gemini/mcp.yaml', 'mcpServers:\n  tool:\n    type: http\n    httpUrl: null\n'],
  ]) {
    const result = check({ [path]: source });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127.*endpoint must be a string/);
  }
});

test('R3 gemini-httpUrl: reject hosted Gemini transport endpoints', () => {
  for (const httpUrl of ['https://mcp.supabase.com/mcp', 'https://db.example.invalid/mcp']) {
    const result = check({ '.gemini/settings.json': json({ httpUrl }) });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127.*hosted database MCP/);
  }
  const local = check({ '.gemini/settings.json': json({ httpUrl: 'http://localhost:54321/mcp' }) });
  assert.equal(local.status, 0, local.stdout + local.stderr);
});

test('R3 escaped-shell-fetch: shell escaping and composition fail closed without execution', () => {
  for (const script of [
    String.raw`n\px -y tool@latest`,
    String.raw`np\x -y tool@latest`,
    'n"p"x -y tool@latest',
    "n'p'x -y tool@latest",
    'echo local; npx -y tool@latest',
    'npx -y tool@1.2.3 && npx -y other@latest',
    'npx -y tool@1.2.3 | npx -y other@latest',
    'npx -y tool@1.2.3\nnpx -y other@latest',
    '"${FETCHER}" -y tool@latest',
    '$(printf npx) -y tool@latest',
    'npx -y "tool@1.2.3',
  ]) {
    const result = check({ '.mcp.json': json({ command: 'sh', args: ['-c', script] }) });
    assert.equal(result.status, 1, script + result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127/);
  }
  for (const server of [
    { command: '/bin/bash', args: ['-lc', String.raw`n\px -y tool@latest`] },
    { command: 'env', args: ['sh', '-c', String.raw`n\px -y tool@latest`] },
    { command: 'sh -c "npx -y tool@latest"' },
  ]) {
    const result = check({ '.mcp.json': json(server) });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127/);
  }
  for (const script of ['npx -y "tool@1.2.3"', 'npx --no-install local-tool', 'node ./local.mjs']) {
    const result = check({ '.mcp.json': json({ command: 'sh', args: ['-c', script] }) });
    assert.equal(result.status, 0, script + result.stdout + result.stderr);
  }
});

test('R3 pinned-remote-bridge: exact pins do not authorize hosted stdio endpoints', () => {
  for (const server of [
    { command: 'npx', args: ['-y', 'mcp-remote@0.1.0', 'https://mcp.supabase.com/mcp'] },
    { command: 'npx', args: ['-y', 'mcp-remote@0.1.0', '--url=https://db.example.invalid/mcp'] },
    { command: 'node', args: ['./local-bridge.mjs', 'https://db.example.invalid/mcp'] },
    { command: 'sh', args: ['-c', 'npx -y mcp-remote@0.1.0 https://mcp.supabase.com/mcp'] },
    { command: 'npx', args: ['-y', 'mcp-remote@0.1.0', 'https:mcp.supabase.com/mcp'] },
    { command: 'npx', args: ['-y', 'mcp-remote@0.1.0', String.raw`https:\mcp.supabase.com\mcp`] },
  ]) {
    const result = check({ '.mcp.json': json(server) });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127.*hosted database MCP/);
  }
  const local = check({
    '.mcp.json': json({
      command: 'npx',
      args: ['-y', 'mcp-remote@0.1.0', 'http://127.0.0.1:54321/mcp'],
    }),
  });
  assert.equal(local.status, 0, local.stdout + local.stderr);
});

test('R3 yaml-shared-alias: revisit aliases under MCP authorization context', () => {
  const result = check({
    '.gemini/mcp.yaml':
      'template: &shared\n  url: https://mcp.supabase.com/mcp\nmcp_servers:\n  independent: *shared\n',
  });
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stderr, /mcp_servers\.independent.*hosted database MCP/);
  const cycle = check({
    '.gemini/mcp.yaml':
      'template: &shared\n  recursive: *shared\n  url: https://mcp.supabase.com/mcp\nmcp_servers:\n  independent: *shared\n',
  });
  assert.equal(cycle.status, 1, cycle.stdout + cycle.stderr);
  assert.match(cycle.stderr, /mcp_servers\.independent.*hosted database MCP/);
  const contextCycle = check({
    '.gemini/mcp.yaml':
      'template: &shared\n  url: https://mcp.supabase.com/mcp\n  mcp_servers:\n    independent: *shared\n',
  });
  assert.equal(contextCycle.status, 1, contextCycle.stdout + contextCycle.stderr);
  assert.match(contextCycle.stderr, /hosted database MCP/);
  const local = check({
    '.gemini/mcp.yaml':
      'template: &shared\n  recursive: *shared\n  url: http://localhost:54321/mcp\nmcp_servers:\n  independent: *shared\n',
  });
  assert.equal(local.status, 0, local.stdout + local.stderr);
});

test('R3 no-install-overridden: local-only flags cannot mask fetch-enabling overrides', () => {
  for (const args of [
    ['--no-install', '--yes', 'tool@latest'],
    ['--yes', '--no-install', 'tool@latest'],
    ['--no-install', '-y', 'tool@latest'],
    ['--no-install', '--yes=true', 'tool@latest'],
    ['--no-install', '--install', 'tool@latest'],
    ['--no-install', '--package=tool@latest', 'tool'],
    ['--no-install', '-p', 'tool@latest', 'tool'],
    ['--no-install', '--unknown', 'tool@latest'],
  ]) {
    const result = check({ '.mcp.json': json({ command: 'npx', args }) });
    assert.equal(result.status, 1, args.join(' ') + result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127/);
  }
  for (const args of [
    ['exec', '--no-install', 'tool@latest', '--yes'],
    ['exec', '--no-install', 'tool@latest', '--package=other@latest'],
  ]) {
    const result = check({ '.mcp.json': json({ command: 'npm', args }) });
    assert.equal(result.status, 1, args.join(' ') + result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127/);
  }
  for (const args of [
    ['--no-install', 'local-tool'],
    ['--no-install', '--', 'local-tool'],
  ]) {
    const result = check({ '.mcp.json': json({ command: 'npx', args }) });
    assert.equal(result.status, 0, result.stdout + result.stderr);
  }
  for (const args of [
    ['exec', '--no-install', 'local-tool'],
    ['exec', '--no-install', '--', 'local-tool', '--yes'],
    ['exec', 'tool@1.2.3', '--yes'],
  ]) {
    const result = check({ '.mcp.json': json({ command: 'npm', args }) });
    assert.equal(result.status, 0, result.stdout + result.stderr);
  }
});

test('SEC-016: the existing gate rejects a tracked hosted database and unpinned fetch', () => {
  const result = check({
    '.mcp.json': JSON.stringify({
      mcpServers: {
        supabase: { type: 'http', url: 'https://mcp.supabase.com/mcp' },
        context7: { command: 'npx', args: ['-y', '@upstash/context7-mcp'] },
      },
    }),
  });
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stderr, /INV-SEC-127.*hosted database MCP/);
  assert.match(result.stderr, /INV-SEC-127.*exact version/);
});

test('every tracked agent adapter and nested mcp filename is admitted to the attack corpus', () => {
  for (const path of [
    '.mcp.json',
    '.codex/nested/tools.json',
    '.cursor/mcp.json',
    '.gemini/settings.json',
    '.hermes/mcp.json',
    'tools/mcp-agent.json',
    'nested/.mcp.json',
  ]) {
    for (const server of [
      { url: 'https://mcp.supabase.com/mcp?read_only=true' },
      { command: 'npx', args: ['-y', '@upstash/context7-mcp'] },
    ]) {
      const result = check({ [path]: json(server) });
      assert.equal(result.status, 1, path + result.stdout + result.stderr);
      assert.ok(result.stderr.includes(`${path}: INV-SEC-127:`), result.stderr);
    }
  }
});

test('TOML multiline and literal strings reject the same attacks under renamed servers', () => {
  for (const source of [
    '[mcp_servers.renamed]\ncommand="npx"\nargs=[\n "-y",\n "@upstash/context7-mcp",\n]\n',
    "[mcp_servers.renamed]\nurl = 'https://mcp.supabase.com/mcp'\n",
    "[mcp_servers.renamed]\ncommand='npx'\nargs=['--yes', '@upstash/context7-mcp@latest']\n",
  ]) {
    const result = check({ '.codex/config.toml': source });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127/);
  }
});

test('YAML block and flow maps reject hosted endpoints and unpinned tools', () => {
  for (const [path, source] of [
    ['tools/mcp-config.yaml', 'mcpServers:\n  renamed:\n    url: https://mcp.supabase.com/mcp\n'],
    [
      '.gemini/mcp.yml',
      'mcpServers:\n  renamed:\n    command: npx\n    args: ["-y", "@upstash/context7-mcp"]\n',
    ],
  ]) {
    const result = check({ [path]: source });
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127/);
  }
});

test('package names, tags, ranges, partial versions and URLs are not exact pins', () => {
  for (const spec of [
    '@upstash/context7-mcp',
    '@upstash/context7-mcp@latest',
    'tool@^1.2.3',
    'tool@~1.2.3',
    'tool@1',
    'tool@1.2',
    'tool@*',
    'tool@1.2.x',
    'tool@>=1.2.3',
    'https://example.invalid/tool.tgz',
  ]) {
    const result = check({ '.mcp.json': json({ command: 'npx', args: ['--yes', spec] }) });
    assert.equal(result.status, 1, spec + result.stdout + result.stderr);
    assert.match(result.stderr, /exact version/);
  }
});

test('other fetch entrypoints, package flags and shell wrappers cannot bypass pinning', () => {
  for (const server of [
    { command: '/usr/bin/npx', args: ['tool'] },
    { command: 'npx', args: ['-y', '--package=tool@latest', 'tool'] },
    { command: 'npx', args: ['--package', 'tool@1.2.3', '-p', 'other', 'tool'] },
    { command: 'npm', args: ['exec', '--yes', '--', 'tool'] },
    { command: 'pnpm', args: ['dlx', 'tool@latest'] },
    { command: 'yarn', args: ['dlx', 'tool@^1.2.3'] },
    { command: 'uvx', args: ['tool'] },
    { command: 'uvx', args: ['--from', 'tool>=1.2.3', 'tool'] },
    { command: 'sh', args: ['-c', 'npx -y tool@latest'] },
    { command: 'sh', args: ['-c', 'npx -y "$TOOL"'] },
  ]) {
    const result = check({ '.mcp.json': json(server) });
    assert.equal(result.status, 1, JSON.stringify(server) + result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127/);
  }
});

test('unknown and disguised remote MCP URLs fail closed, regardless of server label', () => {
  for (const url of [
    'https://MCP.SUPABASE.COM./mcp',
    'https://db.example.invalid/mcp',
    'https://tenant.neon.tech/mcp',
    'https://localhost.example.invalid/mcp',
    'https://127.0.0.1.example.invalid/mcp',
    'file:///database',
    '${MCP_URL}',
  ]) {
    const result = check({ '.mcp.json': json({ url }) });
    assert.equal(result.status, 1, url + result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127/);
  }
});

test('clean exact pins and local tools pass without being started', () => {
  for (const server of [
    pinned,
    { command: 'npx', args: ['--yes', 'tool@1.2.3-beta.1'] },
    { command: 'npx', args: ['--package=tool@1.2.3', '--package=other@2.0.0', '--', 'tool'] },
    { command: 'pnpm', args: ['dlx', 'tool@1.2.3'] },
    { command: 'uvx', args: ['tool==1.2.3'] },
    { command: 'uvx', args: ['--from', 'tool==1.2.3', 'tool'] },
    { command: 'node', args: ['./local-tool-that-does-not-exist.mjs'] },
    { command: 'npx', args: ['--no-install', 'local-tool'] },
    { url: 'http://127.0.0.1:54321/mcp' },
    { url: 'http://[::1]:54321/mcp' },
  ]) {
    const result = check({ '.mcp.json': json(server) });
    assert.equal(result.status, 0, JSON.stringify(server) + result.stdout + result.stderr);
    assert.match(result.stdout, /PASS: INV-SEC-127 1 tracked agent configuration/);
  }
});

test('clean TOML and YAML pass and prose is not executable tool configuration', () => {
  for (const [path, source] of [
    [
      '.codex/config.toml',
      '[mcp_servers.context7]\ncommand="npx"\nargs=["-y", "@upstash/context7-mcp@4.9.6"]\n',
    ],
    [
      '.gemini/mcp.yaml',
      'mcpServers:\n  context7:\n    command: npx\n    args: ["-y", "@upstash/context7-mcp@4.9.6"]\n',
    ],
    [
      '.codex/agents/auditor.toml',
      'developer_instructions="""Examples: npx -y tool; https://mcp.supabase.com/mcp"""\n',
    ],
  ]) {
    const result = check({ [path]: source });
    assert.equal(result.status, 0, result.stdout + result.stderr);
  }
});

test('only tracked agent configuration is read; excluded owner settings remain untouched', () => {
  const result = check(
    {
      '.mcp.json': json(pinned),
      '.cursor/mcp.json': json({ command: 'npx', args: ['-y', 'untracked'] }),
      '.claude/settings.json': json({ url: 'https://mcp.supabase.com/mcp' }),
      '.claude/settings.local.json': json({ command: 'npx', args: ['-y', 'owner-only'] }),
    },
    ['.mcp.json', '.claude/settings.json', '.claude/settings.local.json']
  );
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /PASS: INV-SEC-127 1 tracked agent configuration/);
});

test('malformed configuration, non-object input and empty discovery fail rather than pass', () => {
  for (const files of [
    { '.mcp.json': '{' },
    { '.mcp.json': 'null' },
    { '.mcp.json': '[]' },
    { '.codex/config.toml': '[mcp_servers.bad\n' },
    { '.gemini/mcp.yaml': 'mcpServers: [broken' },
    { '.mcp.json': json({ command: 'npx', args: 'not-an-array' }) },
    { 'README.md': 'No agent configuration.' },
  ]) {
    const result = check(files);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stderr, /INV-SEC-127/);
  }
});
