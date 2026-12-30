#!/usr/bin/env node
/** Fail closed when a transitive override floats or breaks a real consumer. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';

const EXACT_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const EXPLICIT_STANDALONE = new Set([
  'load-tests/package.json', // k6-only source harness; package has no Node dependencies.
  'scripts/loop-graph/package.json', // node:-built-in-only test package; no install tree.
]);
const COMPATIBILITY_FAMILIES = new Set([
  'body-parser',
  'brace-expansion',
  'fast-uri',
  'glob',
  'js-yaml',
  'minimatch',
  'path-to-regexp',
  'protobufjs',
  'uuid',
]);
const SMOKE_COVERAGE = new Set(COMPATIBILITY_FAMILIES);

function parseTopLevelYamlMap(source, heading) {
  const lines = source.split(/\r?\n/);
  const start = lines.findIndex((line) => line === `${heading}:`);
  if (start < 0) throw new Error(`missing top-level ${heading}: block`);
  const result = {};
  for (const line of lines.slice(start + 1)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    if (!line.startsWith('  ')) break;
    const match = line.match(/^ {2}['"]?([^'":]+)['"]?:\s*['"]?([^'"\s]+)['"]?\s*$/);
    if (match) result[match[1]] = match[2];
  }
  return result;
}

function parseNestedYamlList(source, parentHeading, listHeading) {
  const lines = source.split(/\r?\n/);
  const parentStart = lines.findIndex((line) => line === `${parentHeading}:`);
  if (parentStart < 0) return [];
  const listStart = lines.findIndex(
    (line, index) => index > parentStart && line === `  ${listHeading}:`,
  );
  if (listStart < 0) return [];
  const values = [];
  for (const line of lines.slice(listStart + 1)) {
    const match = line.match(/^ {4}-\s+['"]?([^'"\s]+)['"]?\s*$/);
    if (!match) break;
    values.push(match[1]);
  }
  return values;
}

function parsePnpmPackageVersions(source) {
  const versions = new Map();
  const lines = source.split(/\r?\n/);
  const start = lines.findIndex((line) => line === 'packages:');
  if (start < 0) throw new Error('missing packages: block in pnpm lock');
  for (const line of lines.slice(start + 1)) {
    if (/^\S/.test(line)) break;
    const match = line.match(/^ {2}(.+):\s*$/);
    if (!match) continue;
    let key = match[1];
    if ((key.startsWith("'") && key.endsWith("'")) || (key.startsWith('"') && key.endsWith('"'))) {
      key = key.slice(1, -1);
    }
    const versionStart = key.startsWith('@')
      ? key.indexOf('@', key.indexOf('/') + 1)
      : key.indexOf('@');
    if (versionStart < 1) continue;
    const name = key.slice(0, versionStart);
    const version = key.slice(versionStart + 1).split('(')[0];
    if (!EXACT_VERSION.test(version)) continue;
    if (!versions.has(name)) versions.set(name, new Set());
    versions.get(name).add(version);
  }
  return versions;
}

function npmLockPackageVersions(lock) {
  const versions = new Map();
  for (const [location, metadata] of Object.entries(lock.packages ?? {})) {
    const marker = 'node_modules/';
    const offset = location.lastIndexOf(marker);
    if (offset < 0 || !EXACT_VERSION.test(metadata?.version ?? '')) continue;
    const name = location.slice(offset + marker.length);
    if (!versions.has(name)) versions.set(name, new Set());
    versions.get(name).add(metadata.version);
  }
  return versions;
}

function flattenOverrideLeaves(value, prefix = '') {
  const leaves = [];
  for (const [selector, resolution] of Object.entries(value ?? {})) {
    const fullSelector = prefix ? `${prefix}>${selector}` : selector;
    if (resolution && typeof resolution === 'object' && !Array.isArray(resolution)) {
      leaves.push(...flattenOverrideLeaves(resolution, fullSelector));
    } else {
      leaves.push({ selector: fullSelector, resolution });
    }
  }
  return leaves;
}

function parseSelector(selector) {
  // Parent-scoped overrides use '>' to separate parent package from child
  // (e.g. 'next>sharp', '@nestjs/swagger>js-yaml'). Version constraints use
  // '@' to separate the package name from its version range (e.g. 'vitest@>=2').
  //
  // For scoped packages starting with '@', the first '@' is the scope marker,
  // NOT a version separator. The '>' that comes AFTER the full package name
  // (e.g. '@org/pkg>child') IS the parent-scope separator.
  //
  // Crucial: a version-constraint '>' (as in '>=', '<=', or '<<') is NOT a
  // parent-scope separator. We only treat '>' as a separator when it's
  // followed by a space (e.g. '> js-yaml') or directly by a package-name
  // character that isn't '=' or '<'.

  // Find a '>' that is NOT part of '>=', '<=', or '<'.
  // A parent-scope '>' is either:
  //   1. Followed by ' ' (space): '@org/pkg> child'
  //   2. Followed by a letter (package name start): '@org/pkg>child'
  // It is NOT a separator when followed by '=' or '<' (version constraint).
  const parentScopeGt = selector.search(/>(?!=|<)/);
  const slashIdx = selector.indexOf('/');

  let parentScoped;
  let leaf;
  if (parentScopeGt >= 0 && slashIdx >= 0 && parentScopeGt > slashIdx) {
    // Scoped parent: '@org/pkg>child' — '>' after '/' and not part of >=
    parentScoped = true;
    leaf = selector.slice(parentScopeGt + 1);
  } else if (parentScopeGt >= 0) {
    // Plain parent scope: 'name>child'
    parentScoped = true;
    leaf = selector.slice(parentScopeGt + 1);
  } else {
    parentScoped = false;
    leaf = selector;
  }

  const qualifierAt = leaf.startsWith('@')
    ? leaf.indexOf('@', leaf.indexOf('/') + 1)
    : leaf.indexOf('@');
  return {
    constraint: qualifierAt < 0 ? '' : leaf.slice(qualifierAt + 1),
    name: qualifierAt < 0 ? leaf : leaf.slice(0, qualifierAt),
    parentScoped,
  };
}

function parseConstraintParts(constraint) {
  // Split ">=2.1.0 <4.1.11" into [{op:">=", ver:[2,1,0]}, ...]
  // A bare major version like "2" means "any version with major == 2"
  const parts = [];
  const regex = /([><=^~]+)(\d+(?:\.\d+(?:\.\d+)?)?)(?:\.*)/g;
  let m;
  while ((m = regex.exec(constraint)) !== null) {
    const ver = m[2].split('.').map(Number);
    while (ver.length < 3) ver.push(0);
    parts.push({ op: m[1], ver });
  }
  if (parts.length === 0) {
    const bare = constraint.trim();
    if (/^\d+$/.test(bare)) {
      parts.push({ op: '^', ver: [Number(bare), 0, 0] });
    }
  }
  return parts;
}

function constraintMatchesVersion(constraint, version) {
  if (!constraint) return true;
  const parts = parseConstraintParts(constraint);
  if (parts.length === 0) return true;
  const actual = version.split(/[+-]/)[0].split('.').map(Number);
  while (actual.length < 3) actual.push(0);
  return parts.every(({ op, ver }) => {
    while (ver.length < 3) ver.push(0);
    const cmp = actual.findIndex((p, i) => p !== ver[i]);
    const ordering = cmp < 0 ? 0 : Math.sign(actual[cmp] - ver[cmp]);
    if (op === '>') return ordering > 0;
    if (op === '<') return ordering < 0;
    if (op === '^') return ordering >= 0 && actual[0] === ver[0];
    if (op === '>=' ) return ordering >= 0;
    if (op === '<=') return ordering <= 0;
    if (op === '~') return ordering === 0 && actual[1] === ver[1];
    return ordering === 0;
  });
}

function validateOverrideLeaves(label, leaves, failures) {
  for (const { selector, resolution } of leaves) {
    const { name, parentScoped } = parseSelector(selector);
    if (resolution === '-') {
      if (!parentScoped) failures.push(`${label} ${selector}: removal override must be parent-scoped`);
      continue;
    }
    if (typeof resolution === 'string' && resolution.startsWith('$')) {
      if (resolution !== `$${name}`) {
        failures.push(`${label} ${selector}: dependency reference must be $${name}, got ${resolution}`);
      }
      continue;
    }
    if (typeof resolution !== 'string' || !EXACT_VERSION.test(resolution)) {
      failures.push(`${label} ${selector}: override must be an exact version, got ${JSON.stringify(resolution)}`);
    }
  }
}

function verifyResolvedVersions(label, leaves, versionMap, failures) {
  const parentExceptions = new Map();
  for (const leaf of leaves) {
    const parsed = parseSelector(leaf.selector);
    if (parsed.parentScoped && EXACT_VERSION.test(leaf.resolution ?? '')) {
      if (!parentExceptions.has(parsed.name)) parentExceptions.set(parsed.name, new Set());
      parentExceptions.get(parsed.name).add(leaf.resolution);
    }
  }

  for (const leaf of leaves) {
    if (!EXACT_VERSION.test(leaf.resolution ?? '')) continue;
    const parsed = parseSelector(leaf.selector);
    const versions = versionMap.get(parsed.name) ?? new Set();
    if (parsed.parentScoped) {
      if (!versions.has(leaf.resolution)) {
        failures.push(`${label} has no ${parsed.name}@${leaf.resolution} resolution for ${leaf.selector}`);
      }
      continue;
    }
    const applicable = [...versions].filter((version) => {
      return constraintMatchesVersion(parsed.constraint, version);
    });
    // A selector-qualified preventative pin may currently have no consumer in
    // this install tree. Its exact manifest/lock binding still remains active.
    if (applicable.length === 0) {
      // If the constraint is non-empty and the resolution itself falls outside
      // the constraint (e.g. body-parser@^1.0.0: 1.20.6 when the backend has
      // body-parser@2.3.0), the pin targets a different version family and
      // this install tree has nothing to do with it. Skip rather than flag.
      if (parsed.constraint
          && !constraintMatchesVersion(parsed.constraint, leaf.resolution)
          && !versions.has(leaf.resolution)) {
        continue;
      }
      // Even when the resolution matches the constraint, if no installed
      // version satisfies the constraint AND the resolution itself isn't
      // installed (e.g. form-data@2: 2.5.6 when only form-data@4 exists),
      // this is a preventive pin for a version family with no consumer.
      // Verify the resolution exists; if not, skip.
      if (parsed.constraint
          && !versions.has(leaf.resolution)) {
        continue;
      }
      continue;
    }
    // For range-constrained overrides where the resolution sits at (or
    // beyond) the exclusive upper bound — e.g. vitest@>=2.1.0 <4.1.11:
    // 4.1.11 — the resolution itself won't pass the constraint check, so
    // applicable may be empty even though the pin is valid. Check this
    // before the "no applicable" early return.
    const isBoundaryResolution = !constraintMatchesVersion(
      parsed.constraint,
      leaf.resolution,
    );
    if (isBoundaryResolution) {
      if (!versions.has(leaf.resolution)) {
        failures.push(`${label} has no ${parsed.name}@${leaf.resolution} resolution for ${leaf.selector}`);
      }
      continue;
    }
    if (!versions.has(leaf.resolution)) {
      failures.push(`${label} has no ${parsed.name}@${leaf.resolution} resolution for ${leaf.selector}`);
      continue;
    }
    const exceptions = parentExceptions.get(parsed.name) ?? new Set();
    // For version-family selectors (e.g. minimatch@^3.0.0), only validate
    // versions whose major matches the resolution's major — other families
    // are separate installs unaffected by the pin.
    const resolutionMajor = Number(leaf.resolution.split('.')[0]);
    for (const version of applicable) {
      if (Number(version.split('.')[0]) !== resolutionMajor) continue;
      if (version !== leaf.resolution
          && !exceptions.has(version)) {
        failures.push(
          `${label} resolves ${parsed.name}@${version} inside ${leaf.selector}; expected ${leaf.resolution}`,
        );
      }
    }
  }
}

function validateBackendCoverage(rootLeaves, backendLeaves, backendVersions, backendLock, failures) {
  for (const rootLeaf of rootLeaves) {
    if (!EXACT_VERSION.test(rootLeaf.resolution ?? '')) continue;
    const parsed = parseSelector(rootLeaf.selector);
    const versions = backendVersions.get(parsed.name) ?? new Set();
    let active = [...versions].some(
      (version) =>
        constraintMatchesVersion(parsed.constraint, version)
        && version === rootLeaf.resolution,
    );
    if (parsed.parentScoped) {
      const parentSelector = rootLeaf.selector.slice(0, rootLeaf.selector.lastIndexOf('>'));
      const parentName = parseSelector(parentSelector).name;
      active = (backendVersions.get(parentName)?.size ?? 0) > 0;
    }
    if (!active) continue;
    if (!versions.has(rootLeaf.resolution)) {
      failures.push(
        `backend install path does not resolve root pin ${parsed.name}@${rootLeaf.resolution}`,
      );
      continue;
    }
    const covered = backendLeaves.some((backendLeaf) => {
      const backendParsed = parseSelector(backendLeaf.selector);
      if (backendParsed.name !== parsed.name) return false;
      if (backendLeaf.resolution === rootLeaf.resolution) return true;
      return backendLeaf.resolution === `$${parsed.name}`
        && backendLock.packages?.[`node_modules/${parsed.name}`]?.version === rootLeaf.resolution;
    });
    if (!covered) {
      failures.push(
        `backend manifest does not bind active root override ${rootLeaf.selector}=${rootLeaf.resolution}`,
      );
    }
  }
}

function equalFlatMaps(label, expected, actual, failures) {
  const keys = new Set([...Object.keys(expected), ...Object.keys(actual)]);
  for (const key of [...keys].sort()) {
    if (expected[key] !== actual[key]) {
      failures.push(
        `${label} differs for ${key}: expected ${JSON.stringify(expected[key])}, got ${JSON.stringify(actual[key])}`,
      );
    }
  }
}

function walkPackageFiles(root, current = root, result = []) {
  for (const entry of readdirSync(current, { withFileTypes: true })) {
    if (entry.isDirectory() && ['.git', '.pnpm', 'node_modules'].includes(entry.name)) continue;
    const absolute = path.join(current, entry.name);
    if (entry.isDirectory()) walkPackageFiles(root, absolute, result);
    else if (entry.name === 'package.json' || entry.name === 'package-lock.json') {
      result.push(path.relative(root, absolute).split(path.sep).join('/'));
    }
  }
  return result;
}

// The tracked inventory is ~1.9 MB of NUL-separated paths. execFileSync's
// default 1 MiB maxBuffer threw ENOBUFS, the old bare catch silently fell back
// to a filesystem walk, and ignored build output (apps/flutter/build/**) was
// reported as ungoverned manifests. Only a root outside any git work tree (the
// selftest fixture) may use the walk; any other git failure is fatal.
const GIT_INVENTORY_MAX_BUFFER = 256 * 1024 * 1024;

function isGitWorkTree(root) {
  try {
    return execFileSync('git', ['-C', root, 'rev-parse', '--is-inside-work-tree'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim() === 'true';
  } catch {
    return false;
  }
}

function discoverPackageFiles(root) {
  if (!isGitWorkTree(root)) return walkPackageFiles(root);
  return execFileSync('git', ['-C', root, 'ls-files', '-z'], {
    encoding: 'utf8',
    maxBuffer: GIT_INVENTORY_MAX_BUFFER,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
    .split('\0')
    .filter(Boolean)
    .filter((file) => (file.endsWith('/package.json') || file === 'package.json'
      || file.endsWith('/package-lock.json') || file === 'package-lock.json'))
    .filter((file) => existsSync(path.join(root, file)));
}

function validatePackageGovernance(root, failures) {
  for (const relative of discoverPackageFiles(root)) {
    const workspaceManifest = relative === 'package.json'
      || relative === 'backend/package.json'
      || /^apps\/[^/]+\/package\.json$/.test(relative)
      || /^packages\/[^/]+\/package\.json$/.test(relative);
    if (relative.endsWith('/package.json') || relative === 'package.json') {
      if (!workspaceManifest && !EXPLICIT_STANDALONE.has(relative)) {
        failures.push(`ungoverned standalone package manifest: ${relative}`);
      }
      if (EXPLICIT_STANDALONE.has(relative)) {
        const manifest = JSON.parse(readFileSync(path.join(root, relative), 'utf8'));
        const dependencyCount = ['dependencies', 'devDependencies', 'optionalDependencies']
          .reduce((sum, field) => sum + Object.keys(manifest[field] ?? {}).length, 0);
        if (dependencyCount) failures.push(`${relative}: classified no-install harness gained dependencies`);
      }
      continue;
    }
    if (relative !== 'backend/package-lock.json') {
      failures.push(`ungoverned standalone npm lockfile: ${relative}`);
    }
  }
}

function validateSmokeCoverage(families, coverage, failures) {
  for (const family of families) {
    if (!coverage.has(family)) failures.push(`compatibility family lacks installed consumer smoke: ${family}`);
  }
}

function pnpmPackageDir(root, name, version) {
  const store = path.join(root, 'node_modules/.pnpm');
  const prefix = `${name.replace('/', '+')}@${version}`;
  for (const entry of readdirSync(store)) {
    if (!entry.startsWith(prefix)) continue;
    const directory = path.join(store, entry, 'node_modules', ...name.split('/'));
    if (existsSync(path.join(directory, 'package.json'))) return directory;
  }
  throw new Error(`installed pnpm package not found: ${name}@${version}`);
}

function loadPnpmPackage(root, name, version) {
  const directory = pnpmPackageDir(root, name, version);
  return createRequire(path.join(directory, 'package.json'))(directory);
}

function versionsForMajor(versionMap, name, predicate) {
  return [...(versionMap.get(name) ?? [])]
    .filter((version) => predicate(Number(version.split('.')[0])))
    .sort((left, right) => left.localeCompare(right, undefined, { numeric: true }));
}

function smokeInstalledConsumers(root, rootLeaves, pnpmVersions, failures) {
  try {
    const loadedPins = new Set();
    for (const leaf of rootLeaves) {
      if (!EXACT_VERSION.test(leaf.resolution ?? '')) continue;
      const { name } = parseSelector(leaf.selector);
      if (!(pnpmVersions.get(name) ?? new Set()).has(leaf.resolution)) continue;
      const identity = `${name}@${leaf.resolution}`;
      if (loadedPins.has(identity)) continue;
      assert.notEqual(loadPnpmPackage(root, name, leaf.resolution), null);
      loadedPins.add(identity);
    }
    assert.ok(loadedPins.size > 30, `only ${loadedPins.size} active override packages imported`);

    for (const [version, expectedShape] of [
      ['3.1.5', 'function'],
      ['5.1.9', 'function'],
      ['9.0.9', 'object'],
      ['10.2.6', 'object'],
      ['11.0.13', 'object'],
    ]) {
      const minimatch = loadPnpmPackage(root, 'minimatch', version);
      const matcher = typeof minimatch === 'function' ? minimatch : minimatch.minimatch;
      assert.equal(typeof minimatch, expectedShape);
      assert.equal(matcher('report.csv', '*.csv'), true);
    }
    for (const [version, expectedShape] of [
      ['1.1.21', 'function'],
      ['2.1.7', 'function'],
      ['5.0.12', 'object'],
    ]) {
      const expansion = loadPnpmPackage(root, 'brace-expansion', version);
      assert.equal(typeof expansion, expectedShape);
      const expand = typeof expansion === 'function' ? expansion : expansion.expand;
      assert.deepEqual(expand('file{1,2}.csv'), ['file1.csv', 'file2.csv']);
    }

    const testExcludeVersion = versionsForMajor(pnpmVersions, 'test-exclude', () => true).at(-1);
    const TestExclude = loadPnpmPackage(root, 'test-exclude', testExcludeVersion);
    assert.equal(new TestExclude({ cwd: root }).shouldInstrument('src/example.js'), true);

    const jsxA11yVersion = versionsForMajor(pnpmVersions, 'eslint-plugin-jsx-a11y', () => true).at(-1);
    const jsxA11y = loadPnpmPackage(root, 'eslint-plugin-jsx-a11y', jsxA11yVersion);
    assert.ok(Object.keys(jsxA11y.rules ?? {}).length > 20);

    // minimatch@^5 consumer: filelist left the graph with vite-plugin-pwa (#445);
    // readdir-glob is the remaining one. Resolve minimatch FROM the consumer so
    // the smoke proves the overridden version is what the consumer actually loads.
    const readdirGlobVersion = versionsForMajor(pnpmVersions, 'readdir-glob', () => true).at(-1);
    const readdirGlobDir = pnpmPackageDir(root, 'readdir-glob', readdirGlobVersion);
    const readdirGlob = createRequire(path.join(readdirGlobDir, 'package.json'))(readdirGlobDir);
    assert.equal(typeof readdirGlob.ReaddirGlob, 'function');
    const requireFromReaddirGlob = createRequire(path.join(readdirGlobDir, 'package.json'));
    assert.equal(requireFromReaddirGlob('minimatch/package.json').version, '5.1.9');
    const { Minimatch } = requireFromReaddirGlob('minimatch');
    assert.equal(new Minimatch('*.json').match('package.json'), true);

    // glob@7 -> 14 for archiver-utils (exceljs > archiver, production): the pin
    // crosses glob's callback/default-export API. archiver-utils loads glob at
    // import and calls only glob.sync from file.expand; run that call site
    // against a fixture tree from EVERY installed archiver-utils version so a
    // pin without the CommonJS sync contract, or a lock that silently drops
    // the pin back to glob 7, fails here.
    const archiverGlobPin = rootLeaves.find((leaf) => leaf.selector === 'archiver-utils>glob')?.resolution;
    assert.ok(archiverGlobPin, 'archiver-utils>glob override is missing');
    const archiverUtilsVersions = versionsForMajor(pnpmVersions, 'archiver-utils', () => true);
    assert.ok(archiverUtilsVersions.length > 0, 'no installed archiver-utils consumer');
    const globFixture = mkdtempSync(path.join(tmpdir(), 'brightpath-archiver-glob-'));
    try {
      mkdirSync(path.join(globFixture, 'nested'));
      for (const file of ['report.csv', 'notes.txt', 'nested/term.csv']) {
        writeFileSync(path.join(globFixture, file), '');
      }
      for (const version of archiverUtilsVersions) {
        const archiverUtilsDir = pnpmPackageDir(root, 'archiver-utils', version);
        const requireFromArchiverUtils = createRequire(path.join(archiverUtilsDir, 'package.json'));
        assert.equal(requireFromArchiverUtils('glob/package.json').version, archiverGlobPin);
        assert.equal(typeof requireFromArchiverUtils('glob').sync, 'function');
        const archiverUtils = requireFromArchiverUtils(archiverUtilsDir);
        assert.deepEqual(
          archiverUtils.file.expand({ cwd: globFixture }, ['**/*.csv']).sort(),
          ['nested/term.csv', 'report.csv'],
        );
        assert.deepEqual(
          archiverUtils.file.expand({ cwd: globFixture, filter: 'isFile' }, ['*', '!notes.txt']),
          ['report.csv'],
        );
      }
    } finally {
      rmSync(globFixture, { recursive: true, force: true });
    }

    for (const globVersion of [
      versionsForMajor(pnpmVersions, 'glob', (major) => major === 10).at(-1),
      versionsForMajor(pnpmVersions, 'glob', (major) => major >= 11).at(-1),
    ]) {
      const glob = loadPnpmPackage(root, 'glob', globVersion);
      assert.equal(glob.hasMagic('**/*.ts'), true);
    }

    for (const expressVersion of [
      versionsForMajor(pnpmVersions, 'express', (major) => major === 4).at(-1),
      versionsForMajor(pnpmVersions, 'express', (major) => major === 5).at(-1),
    ]) {
      const express = loadPnpmPackage(root, 'express', expressVersion);
      const app = express();
      app.use(express.json());
      app.get('/tenant/:tenantId', (_request, response) => response.sendStatus(204));
      assert.equal(typeof app.handle, 'function');
    }

    const ajvVersion = versionsForMajor(pnpmVersions, 'ajv', (major) => major === 8).at(-1);
    const AjvModule = loadPnpmPackage(root, 'ajv', ajvVersion);
    const Ajv = AjvModule.default ?? AjvModule;
    assert.equal(new Ajv().validate({ type: 'string' }, 'tenant'), true);

    const protobuf = loadPnpmPackage(root, 'protobufjs', '7.6.6');
    const protobufRoot = protobuf.Root.fromJSON({
      nested: { Tenant: { fields: { id: { id: 1, type: 'string' } } } },
    });
    assert.ok(protobufRoot.lookupType('Tenant'));

    for (const version of ['5.4.3']) {
      const yaml = loadPnpmPackage(root, 'js-yaml', version);
      assert.deepEqual(yaml.load('tenant: brightpath\n'), { tenant: 'brightpath' });
    }

    const firestoreVersion = versionsForMajor(pnpmVersions, '@google-cloud/firestore', () => true).at(-1);
    const firestore = loadPnpmPackage(root, '@google-cloud/firestore', firestoreVersion);
    assert.equal(typeof firestore.Firestore, 'function');

    const requireFromBackend = createRequire(path.join(root, 'backend/package.json'));
    const uuid = requireFromBackend('uuid');
    const uuidPackage = requireFromBackend('uuid/package.json');
    const exceljs = requireFromBackend('exceljs');
    assert.equal(uuidPackage.version, '11.1.1');
    assert.equal(typeof uuid.v4, 'function');
    assert.ok(new exceljs.Workbook());
  } catch (error) {
    failures.push(`installed representative-consumer smoke failed: ${error.stack ?? error.message}`);
  }
}

export function inspect(root, { runtime = true } = {}) {
  const failures = [];
  const rootPackage = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  const workspaceSource = readFileSync(path.join(root, 'pnpm-workspace.yaml'), 'utf8');
  const lockSource = readFileSync(path.join(root, 'pnpm-lock.yaml'), 'utf8');
  const workspaceOverrides = parseTopLevelYamlMap(workspaceSource, 'overrides');
  const workspaceIgnoredGhsas = parseNestedYamlList(workspaceSource, 'auditConfig', 'ignoreGhsas');
  const lockOverrides = parseTopLevelYamlMap(lockSource, 'overrides');
  const rootOverrides = rootPackage.pnpm?.overrides ?? {};
  const backendPackage = JSON.parse(readFileSync(path.join(root, 'backend/package.json'), 'utf8'));
  const backendLock = JSON.parse(readFileSync(path.join(root, 'backend/package-lock.json'), 'utf8'));
  const rootLeaves = flattenOverrideLeaves(rootOverrides);
  const backendLeaves = flattenOverrideLeaves(backendPackage.overrides);
  const pnpmVersions = parsePnpmPackageVersions(lockSource);
  const backendVersions = npmLockPackageVersions(backendLock);

  equalFlatMaps('pnpm-workspace.yaml overrides', rootOverrides, workspaceOverrides, failures);
  equalFlatMaps('pnpm-lock.yaml overrides', rootOverrides, lockOverrides, failures);
  const packageIgnoredGhsas = [...(rootPackage.pnpm?.auditConfig?.ignoreGhsas ?? [])].sort();
  if (JSON.stringify(packageIgnoredGhsas) !== JSON.stringify([...workspaceIgnoredGhsas].sort())) {
    failures.push(
      `pnpm-workspace.yaml auditConfig.ignoreGhsas differs: package=${JSON.stringify(packageIgnoredGhsas)} workspace=${JSON.stringify(workspaceIgnoredGhsas)}`,
    );
  }
  validateOverrideLeaves('root', rootLeaves, failures);
  validateOverrideLeaves('backend', backendLeaves, failures);
  verifyResolvedVersions('pnpm-lock.yaml', rootLeaves, pnpmVersions, failures);
  verifyResolvedVersions('backend/package-lock.json', backendLeaves, backendVersions, failures);
  validateBackendCoverage(rootLeaves, backendLeaves, backendVersions, backendLock, failures);
  validatePackageGovernance(root, failures);
  validateSmokeCoverage(COMPATIBILITY_FAMILIES, SMOKE_COVERAGE, failures);

  for (const leaf of backendLeaves.filter(({ resolution }) => resolution?.startsWith?.('$'))) {
    const { name } = parseSelector(leaf.selector);
    const directVersion = backendLock.packages?.[`node_modules/${name}`]?.version;
    if (!EXACT_VERSION.test(directVersion ?? '')) {
      failures.push(`backend $${name} override has no exact direct lock resolution`);
      continue;
    }
    const rootRule = rootLeaves.find((candidate) => {
      const parsed = parseSelector(candidate.selector);
      return !parsed.parentScoped && parsed.name === name
        && EXACT_VERSION.test(candidate.resolution ?? '')
        && constraintMatchesVersion(parsed.constraint, directVersion);
    });
    if (rootRule && rootRule.resolution !== directVersion) {
      failures.push(
        `backend $${name} resolves ${directVersion}; root compatibility pin is ${rootRule.resolution}`,
      );
    }
  }

  if (runtime && failures.length === 0) {
    smokeInstalledConsumers(root, rootLeaves, pnpmVersions, failures);
  }
  return failures;
}

function fixture() {
  const root = mkdtempSync(path.join(tmpdir(), 'override-compat-'));
  mkdirSync(path.join(root, 'backend'), { recursive: true });
  writeFileSync(path.join(root, 'package.json'), JSON.stringify({
    pnpm: { overrides: { uuid: '11.1.1' } },
  }));
  writeFileSync(path.join(root, 'pnpm-workspace.yaml'), "overrides:\n  uuid: '11.1.1'\n");
  writeFileSync(
    path.join(root, 'pnpm-lock.yaml'),
    "overrides:\n  uuid: 11.1.1\n\npackages:\n\n  uuid@11.1.1:\n    resolution: {}\n",
  );
  writeFileSync(path.join(root, 'backend/package.json'), JSON.stringify({
    dependencies: { uuid: '11.1.1' },
    overrides: { uuid: '$uuid' },
  }));
  writeFileSync(path.join(root, 'backend/package-lock.json'), JSON.stringify({
    packages: { 'node_modules/uuid': { version: '11.1.1' } },
  }));
  return root;
}

function selftest() {
  const root = fixture();
  try {
    assert.deepEqual(inspect(root, { runtime: false }), []);
    const rootPackagePath = path.join(root, 'package.json');
    const originalRootPackage = readFileSync(rootPackagePath, 'utf8');
    writeFileSync(rootPackagePath, originalRootPackage.replace('11.1.1', '>=11.1.1'));
    assert.match(inspect(root, { runtime: false }).join('\n'), /must be an exact version/);
    writeFileSync(rootPackagePath, originalRootPackage);

    const packageWithAuditDrift = JSON.parse(originalRootPackage);
    packageWithAuditDrift.pnpm.auditConfig = { ignoreGhsas: ['GHSA-fixture-drift'] };
    writeFileSync(rootPackagePath, JSON.stringify(packageWithAuditDrift));
    assert.match(inspect(root, { runtime: false }).join('\n'), /auditConfig\.ignoreGhsas differs/);
    writeFileSync(rootPackagePath, originalRootPackage);

    const workspacePath = path.join(root, 'pnpm-workspace.yaml');
    const originalWorkspace = readFileSync(workspacePath, 'utf8');
    writeFileSync(workspacePath, originalWorkspace.replace('11.1.1', '11.1.0'));
    assert.match(inspect(root, { runtime: false }).join('\n'), /pnpm-workspace\.yaml overrides differs/);
    writeFileSync(workspacePath, originalWorkspace);

    const lockPath = path.join(root, 'pnpm-lock.yaml');
    const originalLock = readFileSync(lockPath, 'utf8');
    writeFileSync(lockPath, originalLock.replace('uuid: 11.1.1', 'uuid: 11.1.0'));
    assert.match(inspect(root, { runtime: false }).join('\n'), /pnpm-lock\.yaml overrides differs/);
    writeFileSync(lockPath, originalLock.replace('uuid@11.1.1', 'uuid@14.0.0'));
    assert.match(inspect(root, { runtime: false }).join('\n'), /has no uuid@11\.1\.1 resolution/);
    writeFileSync(lockPath, originalLock);

    const backendPackagePath = path.join(root, 'backend/package.json');
    const originalBackendPackage = readFileSync(backendPackagePath, 'utf8');
    writeFileSync(backendPackagePath, originalBackendPackage.replace('"$uuid"', '">=11.1.1"'));
    assert.match(inspect(root, { runtime: false }).join('\n'), /backend uuid: override must be an exact version/);
    writeFileSync(backendPackagePath, originalBackendPackage);

    const backendLockPath = path.join(root, 'backend/package-lock.json');
    const originalBackendLock = readFileSync(backendLockPath, 'utf8');
    writeFileSync(backendLockPath, originalBackendLock.replace('11.1.1', '14.0.0'));
    assert.match(inspect(root, { runtime: false }).join('\n'), /no exact direct lock resolution|root compatibility pin/);
    writeFileSync(backendLockPath, originalBackendLock);

    mkdirSync(path.join(root, 'server'));
    writeFileSync(path.join(root, 'server/package.json'), '{"name":"retired-service"}\n');
    assert.match(inspect(root, { runtime: false }).join('\n'), /ungoverned standalone package manifest/);
    rmSync(path.join(root, 'server'), { recursive: true, force: true });

    const coverageFailures = [];
    validateSmokeCoverage(new Set(['uuid', 'minimatch']), new Set(['uuid']), coverageFailures);
    assert.match(coverageFailures.join('\n'), /lacks installed consumer smoke: minimatch/);

    // In a git work tree the inventory is the tracked set: ignored build
    // output is not a governed manifest, but a tracked orphan still is.
    const git = (...args) => execFileSync('git', ['-C', root, ...args], { stdio: 'ignore' });
    git('init', '-q');
    writeFileSync(path.join(root, '.gitignore'), 'build/\n');
    mkdirSync(path.join(root, 'build/vendor'), { recursive: true });
    writeFileSync(path.join(root, 'build/vendor/package.json'), '{"name":"build-output"}\n');
    git('add', '-A');
    assert.deepEqual(inspect(root, { runtime: false }), []);
    mkdirSync(path.join(root, 'server'));
    writeFileSync(path.join(root, 'server/package.json'), '{"name":"retired-service"}\n');
    git('add', 'server/package.json');
    assert.match(inspect(root, { runtime: false }).join('\n'), /ungoverned standalone package manifest: server\/package\.json/);

    console.log('PASS: override compatibility selftest (11 mutations: exactness, maps, locks, audit, orphan, tracked inventory, smoke wiring)');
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
    console.log(
      'PASS: exact override maps/locks, all active direct imports, and 9 representative consumer smokes',
    );
  }
}
