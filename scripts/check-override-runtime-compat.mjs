#!/usr/bin/env node
/** Fail closed when a compatibility-sensitive transitive override floats. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';

const CONTRACT = Object.freeze({ package: 'uuid', version: '11.1.1' });

function parseTopLevelYamlMap(source, heading) {
  const lines = source.split(/\r?\n/);
  const start = lines.findIndex((line) => line === `${heading}:`);
  if (start < 0) throw new Error(`missing top-level ${heading}: block`);
  const result = {};
  for (const line of lines.slice(start + 1)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    if (!line.startsWith('  ')) break;
    const match = line.match(/^  ['"]?([^'":]+)['"]?:\s*['"]?([^'"\s]+)['"]?\s*$/);
    if (match) result[match[1]] = match[2];
  }
  return result;
}

export function inspect(root, { runtime = true } = {}) {
  const failures = [];
  const rootPackage = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  const workspace = parseTopLevelYamlMap(
    readFileSync(path.join(root, 'pnpm-workspace.yaml'), 'utf8'),
    'overrides',
  );
  const lockOverrides = parseTopLevelYamlMap(
    readFileSync(path.join(root, 'pnpm-lock.yaml'), 'utf8'),
    'overrides',
  );
  const backendPackage = JSON.parse(readFileSync(path.join(root, 'backend/package.json'), 'utf8'));
  const backendLock = JSON.parse(readFileSync(path.join(root, 'backend/package-lock.json'), 'utf8'));
  const bindings = [
    ['package.json pnpm.overrides', rootPackage.pnpm?.overrides?.[CONTRACT.package]],
    ['pnpm-workspace.yaml overrides', workspace[CONTRACT.package]],
    ['pnpm-lock.yaml overrides', lockOverrides[CONTRACT.package]],
    ['backend package-lock resolved version', backendLock.packages?.['node_modules/uuid']?.version],
  ];
  for (const [label, value] of bindings) {
    if (value !== CONTRACT.version) {
      failures.push(`${label} must be exact ${CONTRACT.version}, got ${JSON.stringify(value)}`);
    }
  }
  if (backendPackage.dependencies?.uuid !== '^11.1.1') {
    failures.push(`backend direct uuid consumer range changed: ${JSON.stringify(backendPackage.dependencies?.uuid)}`);
  }
  if (backendPackage.overrides?.uuid !== '$uuid') {
    failures.push(`backend npm override no longer follows its direct uuid contract`);
  }
  const lockText = readFileSync(path.join(root, 'pnpm-lock.yaml'), 'utf8');
  if (!lockText.includes(`uuid@${CONTRACT.version}:`)) {
    failures.push(`pnpm-lock.yaml has no resolved uuid@${CONTRACT.version} package`);
  }
  if (runtime && failures.length === 0) {
    try {
      const requireFromBackend = createRequire(path.join(root, 'backend/package.json'));
      const uuid = requireFromBackend('uuid');
      const uuidPackage = requireFromBackend('uuid/package.json');
      const exceljs = requireFromBackend('exceljs');
      if (uuidPackage.version !== CONTRACT.version || typeof uuid.v4 !== 'function') {
        failures.push('backend CommonJS uuid import did not expose v4 at the pinned version');
      }
      if (typeof exceljs.Workbook !== 'function' || !new exceljs.Workbook()) {
        failures.push('ExcelJS CommonJS consumer smoke failed under the resolved override tree');
      }
    } catch (error) {
      failures.push(`resolved CommonJS consumer smoke failed: ${error.message}`);
    }
  }
  return failures;
}

function fixture() {
  const root = mkdtempSync(path.join(tmpdir(), 'override-compat-'));
  mkdirSync(path.join(root, 'backend'), { recursive: true });
  writeFileSync(path.join(root, 'package.json'), JSON.stringify({ pnpm: { overrides: { uuid: '11.1.1' } } }));
  writeFileSync(path.join(root, 'pnpm-workspace.yaml'), "overrides:\n  uuid: '11.1.1'\n");
  writeFileSync(path.join(root, 'pnpm-lock.yaml'), "overrides:\n  uuid: 11.1.1\n\npackages:\n  uuid@11.1.1: {}\n");
  writeFileSync(path.join(root, 'backend/package.json'), JSON.stringify({ dependencies: { uuid: '^11.1.1' }, overrides: { uuid: '$uuid' } }));
  writeFileSync(path.join(root, 'backend/package-lock.json'), JSON.stringify({ packages: { 'node_modules/uuid': { version: '11.1.1' } } }));
  return root;
}

function selftest() {
  const root = fixture();
  try {
    assert.deepEqual(inspect(root, { runtime: false }), []);
    const rootPackagePath = path.join(root, 'package.json');
    const original = readFileSync(rootPackagePath, 'utf8');
    writeFileSync(rootPackagePath, original.replace('11.1.1', '>=11.1.1'));
    assert.match(inspect(root, { runtime: false }).join('\n'), /must be exact/);
    writeFileSync(rootPackagePath, original);
    const backendLockPath = path.join(root, 'backend/package-lock.json');
    writeFileSync(backendLockPath, readFileSync(backendLockPath, 'utf8').replace('11.1.1', '14.0.0'));
    assert.match(inspect(root, { runtime: false }).join('\n'), /resolved version/);
    writeFileSync(backendLockPath, JSON.stringify({ packages: { 'node_modules/uuid': { version: '11.1.1' } } }));
    const workspacePath = path.join(root, 'pnpm-workspace.yaml');
    writeFileSync(workspacePath, "overrides:\n  uuid: '>=11.1.1'\n");
    assert.match(inspect(root, { runtime: false }).join('\n'), /pnpm-workspace/);
    console.log('PASS: override compatibility selftest (range, resolved-major, manifest drift mutations)');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

if (process.argv.includes('--selftest')) {
  selftest();
} else {
  const failures = inspect(process.cwd());
  if (failures.length) {
    console.error('FAIL: compatibility-sensitive override contract');
    for (const failure of failures) console.error(`  ${failure}`);
    process.exitCode = 1;
  } else {
    console.log('PASS: uuid 11.1.1 exact in both manifests/locks; CommonJS + ExcelJS smoke green');
  }
}
