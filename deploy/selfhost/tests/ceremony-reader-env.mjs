// Shared by the self-host deploy tests (a helper module, not a test file). Feature 05 FR-013 /
// AUTH-CEREMONY-LIFETIMES: the BFF web-ceremony reader
// (backend/src/auth/web-ceremonies/ceremony-limits.config.ts) fails closed when any of its settings
// is absent, so every local stack must carry every one of them. Found 2026-11-28:
// BFF_RECOVERY_LINK_SECONDS was configured nowhere under deploy/, so password recovery refused on
// the staging and self-host stacks.
//
// The required names are read from the reader's own exported map (WEB_CEREMONY_ENV, following its
// spread of identity/identity-ceremony.config.ts IDENTITY_CEREMONY_ENV), never restated here, so the
// deployment checks and the reader cannot drift. Used by synthetic-seed.test.mjs (the generated
// staging env) and backend-env-passthrough.test.mjs (compose, .env.example, README).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SELFHOST = join(dirname(fileURLToPath(import.meta.url)), '..');
export const CEREMONY_READER = join(
  SELFHOST,
  '..',
  '..',
  'backend',
  'src',
  'auth',
  'web-ceremonies',
  'ceremony-limits.config.ts',
);
export const CEREMONY_READER_MAP = 'WEB_CEREMONY_ENV';
export const POSITIVE_INT = /^[1-9][0-9]*$/;

const stripComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

/** The `export const IDENT = 'NAME'` string constant of a source file. */
function stringConstant(source, ident, file) {
  const m = new RegExp(`export const ${ident} = '([A-Z][A-Z0-9_]*)'`).exec(source);
  assert.ok(m, `${file}: no string constant ${ident}`);
  return m[1];
}

/** The file a named import of `ident` resolves to. */
function importedFrom(source, ident, file) {
  for (const m of source.matchAll(/import\s*\{([^}]*)\}\s*from\s*'(\.{1,2}\/[^']+)'/g)) {
    const names = m[1].split(',').map((n) => n.trim().replace(/^type\s+/, ''));
    if (names.includes(ident)) return resolve(dirname(file), `${m[2]}.ts`);
  }
  assert.fail(`${file}: ${ident} is neither declared nor imported`);
}

/** Every environment-variable name in `export const <map> = { ... } as const`, spreads followed. */
export function mapNames(file, map) {
  const source = stripComments(readFileSync(file, 'utf8'));
  const m = new RegExp(`export const ${map} = \\{([\\s\\S]*?)\\} as const;`).exec(source);
  assert.ok(m, `${file}: no exported map ${map}`);
  const names = [];
  for (const raw of m[1].replace(/\s+/g, ' ').split(',')) {
    const entry = raw.trim();
    if (entry === '') continue;
    let e;
    if ((e = /^\.\.\.(\w+)$/.exec(entry))) names.push(...mapNames(importedFrom(source, e[1], file), e[1]));
    else if ((e = /^\w+: '([A-Z][A-Z0-9_]*)'$/.exec(entry))) names.push(e[1]);
    else if ((e = /^\w+: (\w+)$/.exec(entry))) names.push(stringConstant(source, e[1], file));
    else assert.fail(`${file}: ${map} entry not understood: ${entry}`);
  }
  return names;
}

/**
 * The names the ceremony reader requires. Refuses a vacuous scan: at least eight names, no
 * duplicate, one resolved from the reader's own constant and one reached only through the spread.
 */
export function ceremonyReaderEnvNames() {
  const names = mapNames(CEREMONY_READER, CEREMONY_READER_MAP);
  assert.ok(names.length >= 8, `only ${names.length} names read from ${CEREMONY_READER_MAP}`);
  assert.equal(new Set(names).size, names.length, `duplicate names in ${CEREMONY_READER_MAP}`);
  assert.ok(names.includes('BFF_RECOVERY_LINK_SECONDS'), 'the reader constant was not resolved');
  assert.ok(names.includes('BFF_SETUP_LINK_SECONDS'), 'the spread map was not followed');
  return names;
}

/** Keys and raw values of the backend service's `environment:` mapping in a compose file. */
export function backendEnvironment(composeFile) {
  const lines = readFileSync(join(SELFHOST, composeFile), 'utf8').split('\n');
  const start = lines.indexOf('  backend:');
  assert.ok(start >= 0, `${composeFile} has no backend service`);
  const env = lines.indexOf('    environment:', start);
  assert.ok(env > start, `${composeFile}: the backend service has no environment mapping`);
  const keys = new Map();
  for (let i = env + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue;
    if (!line.startsWith('      ')) break;
    const m = /^ {6}([A-Z][A-Z0-9_]*):(.*)$/.exec(line);
    if (m) keys.set(m[1], m[2].trim());
  }
  return keys;
}
