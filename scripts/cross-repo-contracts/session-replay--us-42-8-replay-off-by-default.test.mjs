// Moved from backend/src/session-replay/us-42-8-replay-off-by-default.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/session-replay");
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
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
function walk(dir, out = []) {
    const entries = readdirSync(dir);
    // INV-VERIFY-002: a missing or renamed portal source tree must fail here,
    // not return an empty corpus the absence assertion below calls clean.
    if (entries.length === 0) throw new Error(`scanned only 0 entries in ${dir}`);
    for (const name of entries) {
        if (name === 'node_modules' || name.startsWith('.'))
            continue;
        const path = join(dir, name);
        if (statSync(path).isDirectory())
            walk(path, out);
        else if (/\.(ts|tsx|js|jsx|html)$/.test(name))
            out.push(path);
    }
    return out;
}
it('the portal declares no replay SDK dependency', () => {
    const pkg = JSON.parse(readFileSync(join(repoRoot, 'apps/portal/package.json'), 'utf8'));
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
    const isTestFile = (file) => /\.(test|spec)\.[jt]sx?$/.test(file) || /[\\/]src[\\/]tests[\\/]/.test(file);
    const offenders = walk(join(repoRoot, 'apps/portal/src')).filter((file) => {
        if (isTestFile(file))
            return false;
        const text = readFileSync(file, 'utf8');
        return (REPLAY_SDKS.some((sdk) => text.includes(`'${sdk}'`) || text.includes(`"${sdk}"`)) ||
            /replayIntegration\s*\(|new\s+Replay\s*\(|rrweb\.record\s*\(/.test(text));
    });
    expect(offenders).toEqual([]);
});
it('the native app declares no replay SDK and pins Sentry replay and screenshots off', () => {
    const pubspec = readFileSync(join(repoRoot, 'apps/flutter/pubspec.yaml'), 'utf8');
    for (const sdk of REPLAY_SDKS)
        expect(pubspec).not.toMatch(new RegExp(`^\\s+${sdk}\\s*:`, 'm'));
    const privacy = join(repoRoot, 'apps/flutter/lib/core/monitoring/sentry_privacy.dart');
    expect(existsSync(privacy)).toBe(true);
    const text = readFileSync(privacy, 'utf8');
    expect(text).toMatch(/attachScreenshot\s*=\s*false/);
    expect(text).toMatch(/replay\.sessionSampleRate\s*=\s*0\.0/);
    expect(text).toMatch(/replay\.onErrorSampleRate\s*=\s*0\.0/);
});
