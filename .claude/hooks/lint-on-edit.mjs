#!/usr/bin/env node
// PostToolUse advisor: runs eslint --max-warnings=0 against just the edited file
// for backend/src or apps/portal/src TypeScript. Quiet on success, prints on
// failure. Never blocks — backend-deploy.yml and ci-comprehensive.yml are still
// the gate; this just surfaces violations during the edit loop so they don't
// pile up while CI quota is exhausted (Q-2).

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve, relative, sep, posix } from 'node:path';

const cwd = process.cwd();
const toPosix = (p) => p.split(sep).join(posix.sep);

function pickSurface(absPath) {
  const rel = toPosix(relative(cwd, absPath));
  if (rel.startsWith('..')) return null;
  if (/\.(test|spec)\.[tj]sx?$/.test(rel)) return null;
  if (rel.endsWith('.d.ts')) return null;

  if (rel.startsWith('backend/src/') && rel.endsWith('.ts')) {
    return { root: 'backend', relFile: rel.slice('backend/'.length) };
  }
  if (rel.startsWith('apps/portal/src/') && /\.(ts|tsx)$/.test(rel)) {
    return { root: 'apps/portal', relFile: rel.slice('apps/portal/'.length) };
  }
  return null;
}

function readInput() {
  return new Promise((res, rej) => {
    let buf = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (c) => (buf += c));
    process.stdin.on('end', () => {
      try {
        res(JSON.parse(buf || '{}'));
      } catch (e) {
        rej(e);
      }
    });
    process.stdin.on('error', rej);
  });
}

const event = await readInput();
const input = event.tool_input || {};
const filePath = input.file_path || input.path;
if (!filePath) process.exit(0);

const abs = resolve(filePath);
if (!existsSync(abs)) process.exit(0);

// Flutter surface: auto-format the edited .dart file (dart format is ~0.3s and
// semantics-neutral). eslint has no Dart story, so this is the whole treatment;
// flutter-ci's format check is the gate this pre-empts. Quiet always.
{
  const rel = toPosix(relative(cwd, abs));
  if (rel.startsWith('apps/flutter/') && rel.endsWith('.dart') &&
      !rel.includes('/.dart_tool/') && !rel.endsWith('.g.dart') &&
      !rel.endsWith('.freezed.dart')) {
    spawnSync('dart', ['format', abs], {
      encoding: 'utf8',
      timeout: 15_000,
      windowsHide: true,
      env: { ...process.env, FLUTTER_SUPPRESS_ANALYTICS: 'true' },
    });
    process.exit(0); // formatter surface only — no eslint for Dart
  }
}

const surface = pickSurface(abs);
if (!surface) process.exit(0);

const surfaceRoot = resolve(cwd, surface.root);
const quoted = `"${surface.relFile.replace(/"/g, '\\"')}"`;
const result = spawnSync(
  `npx --no-install eslint ${quoted} --max-warnings=0 --no-error-on-unmatched-pattern`,
  {
    cwd: surfaceRoot,
    encoding: 'utf8',
    timeout: 60_000,
    shell: true,
    windowsHide: true,
  },
);

// Spawn itself failed (npx missing, EINVAL, etc) — don't report a fake lint failure.
if (result.status === null) process.exit(0);
if (result.status === 0) process.exit(0);

const out = (result.stdout || '') + (result.stderr || '');
process.stderr.write(
  `\n[lint-on-edit] ${surface.relFile} fails ${surface.root}/lint:ci (--max-warnings=0).\n` +
    'Fix before pushing — the CI gate blocks --max-warnings>0.\n\n' +
    out.split('\n').slice(0, 60).join('\n') +
    '\n',
);
// Exit 0 so this is advisory only.
process.exit(0);
