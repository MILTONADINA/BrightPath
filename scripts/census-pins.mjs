// PREFLIGHT G3.3 / G5.5: the one writer of the census pin files.
//   node scripts/census-pins.mjs --check
//   node scripts/census-pins.mjs --write [<pin name> ...] [--expect <pin>=<n> ...]
// The counts are measured by the specs' own helpers, inside jest (the AppModule
// graph needs it). No spec or clause gives any pin a free direction, so --write
// moves a pin, up or down, only when called with that pin's name (INV-VERIFY-240):
// compiledBindings, typedCatalogueBindings, cataloguedTenantRoutes,
// deciderCounts.<Decider>. Nothing permits a route with no decider.
// --expect also requires the measured value of a named pin to equal n.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const PIN_FILES = Object.freeze({
  g55: 'backend/src/common/guards/release-operation-disabled.census.G5.5.pins.json',
  g33: 'backend/src/common/tenancy/G3.3.catalogue-scope-census.pins.json',
});
const SHAPE = Object.freeze({
  g55: ['compiledBindings', 'typedCatalogueBindings'],
  g33: ['cataloguedTenantRoutes', 'deciderCounts'],
});
const USAGE = 'usage: census-pins.mjs --check | --write [<pin name> ...] [--expect <pin>=<n> ...]';
const MEASURER = 'census-pins\\.measure\\.spec-helper\\.ts$';

/** `{ 'name' | 'deciderCounts.Decider': count }`, refusing anything else. */
function countsOf(set, value, origin) {
  assert.deepEqual(
    Object.keys(value ?? {}).sort(),
    [...SHAPE[set]].sort(),
    `${origin}: wrong keys`
  );
  const counts = new Map();
  for (const name of SHAPE[set]) {
    const nested = name === 'deciderCounts';
    const entries = nested
      ? Object.entries(value[name]).map(([k, v]) => [`${name}.${k}`, v])
      : [[name, value[name]]];
    assert.ok(entries.length > 0, `${origin}: ${name} is empty`);
    for (const [key, count] of entries) {
      assert.ok(Number.isSafeInteger(count) && count > 0, `${origin}: invalid ${key}`);
      counts.set(key, count);
    }
  }
  return counts;
}

const sortKeys = (value) =>
  value && typeof value === 'object'
    ? Object.fromEntries(
        Object.keys(value)
          .sort()
          .map((key) => [key, sortKeys(value[key])])
      )
    : value;

/** `--write a --expect a=3` -> { mode, named: ['a'], expected: Map { a => 3 } }. */
export function parseArgs([mode, ...rest]) {
  const named = [];
  const expected = new Map();
  for (let i = 0; i < rest.length; i += 1) {
    if (rest[i] !== '--expect') {
      named.push(rest[i]);
      continue;
    }
    const [, pin, count] = /^([^=]+)=(\d+)$/.exec(rest[(i += 1)] ?? '') ?? [];
    assert.ok(pin && !expected.has(pin), `${USAGE}\none --expect <pin>=<n> per pin`);
    expected.set(pin, Number(count));
  }
  assert.ok(mode === '--write' || (mode === '--check' && rest.length === 0), USAGE);
  for (const pin of expected.keys())
    assert.ok(named.includes(pin), `${USAGE}\n--expect ${pin}: also name the pin`);
  return { mode, named, expected };
}

/** Compare measured counts with the pin files; write only if every change is permitted. */
export function runCensusPins(mode, { root, measured, named = [], expected = new Map() }) {
  assert.ok(
    mode === '--write' || (mode === '--check' && named.length === 0 && expected.size === 0),
    USAGE
  );
  const known = new Set();
  const stale = [];
  const refused = [];
  const summary = [];
  const values = new Map();
  const plans = Object.entries(PIN_FILES).map(([set, path]) => {
    let pinned;
    try {
      pinned = JSON.parse(readFileSync(join(root, path), 'utf8'));
    } catch (error) {
      throw new Error(
        `${path}: unreadable (${error.message}). On a merge conflict keep either side, ` +
          'then run --write with the name of each pin --check reports as moved.'
      );
    }
    const before = countsOf(set, pinned, path);
    const after = countsOf(set, measured[set], `measured ${set}`);
    for (const name of [...new Set([...before.keys(), ...after.keys()])].sort()) {
      const was = before.get(name) ?? 0;
      const now = after.get(name) ?? 0;
      known.add(name);
      values.set(name, now);
      if (name === 'deciderCounts.NONE')
        refused.push(`${name}: ${now} catalogued tenant route(s) have no authority decider`);
      else if (mode === '--write' && was !== now && !named.includes(name))
        refused.push(`${name}: pinned ${was}, measured ${now}; review it, then name it to --write`);
      if (was !== now) stale.push(`${name}: pinned ${was}, measured ${now} (${path})`);
      if (!name.startsWith('deciderCounts.')) summary.push(`${name}=${now}`);
    }
    return { path, text: `${JSON.stringify(sortKeys(measured[set]), null, 2)}\n` };
  });
  const unknown = named.filter((name) => !known.has(name));
  assert.deepEqual(unknown, [], `unknown pin name: ${unknown.join(' ')}`);
  for (const [name, wanted] of expected)
    if (values.get(name) !== wanted)
      refused.push(`${name}: measured ${values.get(name)}, expected ${wanted}`);
  const lines = [...stale.map((s) => `STALE ${s}`), ...refused.map((r) => `REFUSED ${r}`)];
  if (refused.length > 0) return { code: 1, lines };
  if (mode === '--check' && stale.length > 0) {
    lines.push(
      'FAIL: stale census pins; review, then run node scripts/census-pins.mjs --write <moved pin names>'
    );
    return { code: 1, lines };
  }
  if (mode === '--write' && stale.length > 0)
    for (const { path, text } of plans) writeFileSync(join(root, path), text);
  lines.push(`PASS: census pins ${summary.join(' ')} mode=${mode}`);
  return { code: 0, lines };
}

/** Run the specs' own measuring functions over the real AppModule graph. */
function measureWithJest(root) {
  const dir = mkdtempSync(join(tmpdir(), 'census-pins-'));
  const out = join(dir, 'measured.json');
  try {
    const run = spawnSync(
      'pnpm',
      ['--filter', 'backend', 'exec', 'jest', `--testRegex=${MEASURER}`, '--maxWorkers=2'],
      {
        cwd: root,
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024,
        env: {
          ...process.env,
          CENSUS_PINS_OUT: out,
          NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --max-old-space-size=8192`.trim(),
        },
      }
    );
    assert.ok(
      run.status === 0 && existsSync(out),
      `census measurement failed (status ${run.status})\n${run.stdout}\n${run.stderr}`
    );
    return JSON.parse(readFileSync(out, 'utf8'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Refuse a bad call before the slow measurement.
  const { mode, named, expected } = parseArgs(process.argv.slice(2));
  const root = resolve(import.meta.dirname, '..');
  const measured = measureWithJest(root);
  const { code, lines } = runCensusPins(mode, { root, measured, named, expected });
  console.log(lines.join('\n'));
  process.exitCode = code;
}
