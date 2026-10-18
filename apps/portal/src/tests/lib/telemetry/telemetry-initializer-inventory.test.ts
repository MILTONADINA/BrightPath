/**
 * INV-SEC-032 — no telemetry SDK can start outside the gate, and no session
 * replay initialiser ships.
 *
 * Behavioural tests prove each KNOWN initialiser consults the gate; this
 * inventory proves there is no UNKNOWN one. It scans every production source
 * file for a telemetry SDK reference and requires the set to equal a reviewed
 * list. A new file that mentions an SDK fails here until it is registered, and
 * a registered initialiser must import the gate.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(__dirname, '../../..');
const PORTAL = path.resolve(SRC, '..');

/** Anything that names a telemetry SDK package or a provider-registry module. */
const SDK_REFERENCE =
  /@sentry\/|posthog-js|@datadog\/|@bugsnag\/|["']logrocket["']|\$\{["'](?:sentry|datadog|bugsnag)["']\}/;

/** Files that can START an SDK, each of which must consult the gate itself. */
const INITIALISERS = [
  'lib/monitoring/sentry.ts',
  'lib/monitoring/errorReporting/reporter.ts',
  'lib/monitoring/service.ts',
  'lib/posthog.ts',
];

/**
 * Files that name an SDK but cannot start one on their own:
 *  - providers/init.ts holds the registry's start functions and is reachable
 *    only through service.ts (asserted below);
 *  - the others only capture to an already-started SDK, or list provider names.
 */
const NON_STARTING_REFERENCES = [
  'lib/monitoring/providers/init.ts',
  'lib/monitoring/providers/capture.ts',
  'lib/monitoring/providers/types.ts',
  'components/settings/MonitoringSettings.tsx',
];

function productionSources(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (path.relative(SRC, full) === 'tests') continue;
      productionSources(full, out);
    } else if (/\.(?:ts|tsx)$/.test(entry.name) && !/\.test\.(?:ts|tsx)$/.test(entry.name)) {
      out.push(path.relative(SRC, full).split(path.sep).join('/'));
    }
  }
  return out;
}

const sources = productionSources(SRC);
const read = (file: string) => readFileSync(path.join(SRC, file), 'utf8');

describe('telemetry SDK inventory', () => {
  it('scans a real production tree', () => {
    expect(sources.length).toBeGreaterThan(1000);
    expect(sources).toContain('main.tsx');
  });

  it('finds exactly the reviewed set of files that reference a telemetry SDK', () => {
    const referencing = sources.filter((file) => SDK_REFERENCE.test(read(file))).sort();
    expect(referencing).toEqual([...INITIALISERS, ...NON_STARTING_REFERENCES].sort());
  });

  it.each(INITIALISERS)('%s consults the telemetry gate', (file) => {
    const source = read(file);
    expect(source).toMatch(/from ['"]@\/lib\/telemetry\/telemetry-gate['"]/);
    expect(source).toMatch(/\bisTelemetryPermitted\(/);
  });

  it('keeps the provider registry reachable only through the gated service', () => {
    const importers = sources.filter((file) =>
      /from ['"](?:@\/lib\/monitoring\/providers\/init|\.\/providers\/init)['"]/.test(read(file)),
    );
    expect(importers).toEqual(['lib/monitoring/service.ts']);
  });

  it('ships no session replay initialiser', () => {
    expect(existsSync(path.join(SRC, 'lib/sentry.ts'))).toBe(false);
    const replay = sources.filter((file) =>
      /\breplayIntegration\b|Sentry\.Replay\b|\breplaysSessionSampleRate\b|\breplaysOnErrorSampleRate\b/.test(
        read(file),
      ),
    );
    expect(replay).toEqual([]);
  });

  it('starts optional telemetry from the entry point only through the gate, inside each key check', () => {
    const main = read('main.tsx');
    expect(main).toMatch(/from ["']\.\/lib\/telemetry\/telemetry-gate["']/);
    // The launcher's performance contract (scripts/lighthouse-ci.test.mjs) keeps
    // the key check outermost; the gate sits inside it, in front of the import.
    expect(main).toMatch(
      /if \(import\.meta\.env\.VITE_SENTRY_DSN\) \{\s*if \(isTelemetryPermitted\("sentry"\)\) \{\s*import\("\.\/lib\/monitoring\/sentry"\)/,
    );
    expect(main).toMatch(
      /if \(import\.meta\.env\.VITE_POSTHOG_KEY\) \{\s*if \(isTelemetryPermitted\("posthog"\)\) \{\s*import\("\.\/lib\/posthog"\)/,
    );
    // And nothing else in the entry point loads either provider.
    expect(main.match(/import\(["']\.\/lib\/(?:posthog|monitoring\/sentry)["']\)/g)).toHaveLength(2);
  });

  it('documents the explicit build flags in the example environment', () => {
    expect(existsSync(path.join(PORTAL, '.env.example'))).toBe(true);
    const example = readFileSync(path.join(PORTAL, '.env.example'), 'utf8');
    expect(example).toMatch(/^VITE_TELEMETRY_SENTRY_ENABLED=false$/m);
    expect(example).toMatch(/^VITE_TELEMETRY_POSTHOG_ENABLED=false$/m);
  });
});
