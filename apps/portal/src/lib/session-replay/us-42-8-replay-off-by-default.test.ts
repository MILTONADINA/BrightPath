// INV-VERIFY-024-TOPOLOGY: Verifies the portal replay default mirrors the backend-published session-replay contract module and package manifest.
/**
 * US-42.8 (privacy officer): session replay and screen capture are off by
 * default and allowlisted on the portal (web variant). Independent test: with
 * default configuration no replay SDK is loaded, no replay request is made and
 * seeded sensitive canaries never appear in any payload or signal.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  REPLAY_DENIALS,
  REPLAY_PRIVACY_SIGNALS,
  SessionReplayController,
  signalForDenial,
  type ReplayCandidate,
  type ReplayCaptureSink,
  type ReplayPolicy,
  type ReplaySignalDetail,
} from './index';

const repoRoot = path.resolve(__dirname, '../../../../..');
const backendPolicy = readFileSync(
  path.join(repoRoot, 'backend/src/session-replay/session-replay.policy.ts'),
  'utf8',
);
const portalPackage = JSON.parse(
  readFileSync(path.join(repoRoot, 'apps/portal/package.json'), 'utf8'),
) as Record<string, Record<string, string> | undefined>;

const REPLAY_SDK_PACKAGES = [
  'rrweb',
  'rrweb-snapshot',
  '@rrweb/record',
  '@sentry/replay',
  '@sentry-internal/replay',
  'logrocket',
  '@fullstory/browser',
  '@hotjar/browser',
  'posthog-js',
  'smartlook-client',
  '@openreplay/tracker',
];

const canaryRecord = {
  title: 'status',
  note: 'grade: 91 diagnosis: asthma device_fingerprint=fp-123',
};
const candidates: ReplayCandidate[] = [
  { variant: 'WEB', surface: '/status', eventType: 'page_view', contentKind: 'STATIC', record: { title: 'ok' } },
  { variant: 'WEB', surface: '/login', eventType: 'page_view', contentKind: 'INPUT', record: { password: 'canary-pw' } },
  { variant: 'WEB', surface: '/status', eventType: 'keypress', contentKind: 'ACCESSIBILITY_INPUT', record: {} },
  { variant: 'WEB', surface: '/status', eventType: 'page_view', contentKind: 'STATIC', record: canaryRecord },
];

afterEach(() => vi.restoreAllMocks());

describe('US-42.8 replay is off by default on the portal', () => {
  it('the portal declares no replay SDK dependency', () => {
    const deps = {
      ...portalPackage.dependencies,
      ...portalPackage.devDependencies,
      ...portalPackage.optionalDependencies,
    };
    for (const name of REPLAY_SDK_PACKAGES) expect(deps).not.toHaveProperty(name);
  });

  it('default configuration captures nothing, sends nothing and leaks no canary', () => {
    globalThis.fetch ??= (() =>
      Promise.reject(new Error('no network'))) as typeof fetch;
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const signals: ReplaySignalDetail[] = [];
    const controller = new SessionReplayController({
      onSignal: (detail) => signals.push(detail),
    });
    for (const candidate of candidates) {
      expect(controller.capture(candidate)).toMatchObject({
        capture: false,
        reason: 'KILL_SWITCH',
      });
    }
    expect(controller.queuedCount).toBe(0);
    expect(controller.flush()).toBe(0);
    expect(controller.killSwitchOn).toBe(true);
    expect(controller.retentionDays).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    const serialized = JSON.stringify(signals);
    expect(serialized).not.toMatch(/canary-pw|fp-123|asthma|\/login/);
  });
});

describe('US-42.8 allowlisted low-risk replay with consent and kill switch', () => {
  const policy: ReplayPolicy = {
    killSwitch: false,
    approvedInventories: new Set(['SESSION_REPLAY']),
    allowlistedSurfaces: new Set(['WEB:/status']),
    excludedFields: new Set(),
    replayEventInventory: new Set(['page_view']),
    retentionDays: 30,
  };

  it('only the allowlisted static surface is captured, and no credential leaves', () => {
    const sent: { record: unknown }[] = [];
    const sink: ReplayCaptureSink = { send: (events) => sent.push(...events) };
    const signals: ReplaySignalDetail[] = [];
    const controller = new SessionReplayController({
      policy,
      context: { consent: 'GRANTED', providerAvailable: true },
      sink,
      onSignal: (detail) => signals.push(detail),
    });
    const results = candidates.map((c) => controller.capture(c));
    expect(results.map((r) => r.capture)).toEqual([true, false, false, false]);
    expect(results.slice(1).map((r) => ('reason' in r ? r.reason : null))).toEqual([
      'SURFACE_NOT_ALLOWLISTED',
      'EVENT_NOT_IN_INVENTORY',
      'SENSITIVE_CANARY',
    ]);
    expect(signals.map((s) => s.signal)).toEqual([
      REPLAY_PRIVACY_SIGNALS.CAPTURE_DENIED,
      REPLAY_PRIVACY_SIGNALS.EVENT_SCHEMA_DENIED,
      REPLAY_PRIVACY_SIGNALS.EXTERNAL_DISCLOSURE_DENIED,
    ]);
    controller.withdrawConsent();
    expect(controller.flush()).toBe(0);
    expect(sent).toHaveLength(0);
    expect(JSON.stringify([sent, signals])).not.toMatch(/canary-pw|fp-123|asthma/);
  });

  it('every denial in the backend vocabulary maps to a US-42.8 signal', () => {
    const named = Object.values(REPLAY_PRIVACY_SIGNALS) as string[];
    for (const reason of REPLAY_DENIALS) expect(named).toContain(signalForDenial(reason));
    for (const signal of named) expect(backendPolicy).toContain(`'${signal}'`);
    // Non-vacuous: the signals are the backend module's exported vocabulary.
    expect(backendPolicy).toMatch(/export const REPLAY_PRIVACY_SIGNALS = Object\.freeze\(\{/);
    expect(named.length).toBeGreaterThan(0);
  });
});
