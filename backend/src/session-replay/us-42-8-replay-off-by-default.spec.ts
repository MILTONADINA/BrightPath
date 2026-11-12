import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEFAULT_REPLAY_POLICY,
  decideReplayCapture,
} from './session-replay.policy';

const repoRoot = join(__dirname, '..', '..', '..');

/** Known session-replay / screen-capture SDK package names (web and native). */
const REPLAY_SDKS = [
  'rrweb',
  '@sentry/replay',
  '@sentry-internal/replay',
  'logrocket',
  '@fullstory/browser',
  'fullstory',
  'hotjar',
  '@hotjar/browser',
  'smartlook',
  'smartlook-client',
  '@microsoft/clarity',
  'mouseflow',
  'posthog-js',
  '@datadog/browser-rum',
  'openreplay',
  '@openreplay/tracker',
  'uxcam',
  'flutter_uxcam',
  'smartlook_flutter',
  'instabug_flutter',
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(ts|tsx|js|jsx|html)$/.test(name)) out.push(path);
  }
  return out;
}

describe('US-42.8 replay and screen capture are off by default on portal and native', () => {
  it('the portal declares no replay SDK dependency', () => {
    const pkg = JSON.parse(
      readFileSync(join(repoRoot, 'apps/portal/package.json'), 'utf8'),
    ) as Record<string, Record<string, string> | undefined>;
    const deps = Object.keys({
      ...pkg.dependencies,
      ...pkg.devDependencies,
      ...pkg.optionalDependencies,
    });
    expect(deps.filter((d) => REPLAY_SDKS.includes(d))).toEqual([]);
  });

  it('portal source loads no replay SDK and calls no replay integration', () => {
    // Test files are never bundled into the shipped portal; they legitimately
    // name the SDKs to assert their absence, so only shipped source is scanned.
    const isTestFile = (file: string) =>
      /\.(test|spec)\.[jt]sx?$/.test(file) || /[\\/]src[\\/]tests[\\/]/.test(file);
    const offenders = walk(join(repoRoot, 'apps/portal/src')).filter((file) => {
      if (isTestFile(file)) return false;
      const text = readFileSync(file, 'utf8');
      return (
        REPLAY_SDKS.some(
          (sdk) => text.includes(`'${sdk}'`) || text.includes(`"${sdk}"`),
        ) ||
        /replayIntegration\s*\(|new\s+Replay\s*\(|rrweb\.record\s*\(/.test(text)
      );
    });
    expect(offenders).toEqual([]);
  });

  it('the native app declares no replay SDK and pins Sentry replay and screenshots off', () => {
    const pubspec = readFileSync(
      join(repoRoot, 'apps/flutter/pubspec.yaml'),
      'utf8',
    );
    for (const sdk of REPLAY_SDKS)
      expect(pubspec).not.toMatch(new RegExp(`^\\s+${sdk}\\s*:`, 'm'));
    const privacy = join(
      repoRoot,
      'apps/flutter/lib/core/monitoring/sentry_privacy.dart',
    );
    expect(existsSync(privacy)).toBe(true);
    const text = readFileSync(privacy, 'utf8');
    expect(text).toMatch(/attachScreenshot\s*=\s*false/);
    expect(text).toMatch(/replay\.sessionSampleRate\s*=\s*0\.0/);
    expect(text).toMatch(/replay\.onErrorSampleRate\s*=\s*0\.0/);
  });

  it('seeded sensitive canaries never pass the default policy', () => {
    const canaries = [
      { grade: 'B+' },
      { diagnosis: 'x' },
      { device_fingerprint: 'y' },
      'eyJ.a.b',
    ];
    for (const payload of canaries) {
      for (const variant of ['WEB', 'NATIVE'] as const) {
        expect(
          decideReplayCapture(
            DEFAULT_REPLAY_POLICY,
            { consent: 'GRANTED', providerAvailable: true },
            variant,
            '/status',
            payload,
          ).capture,
        ).toBe(false);
      }
    }
  });
});
