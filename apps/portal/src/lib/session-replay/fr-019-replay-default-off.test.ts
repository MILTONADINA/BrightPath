// INV-VERIFY-024-TOPOLOGY: Verifies the portal replay policy mirrors the backend-published session-replay contract module, which the portal cannot import.
/**
 * FR-019 (BP-SESSION-REPLAY-001 / AC BP-SESSION-REPLAY-CAPTURE-AC-001):
 * portal session replay is default off, loads no SDK, makes no request, and
 * captures nothing outside the allowlist; the vocabulary mirrors the backend.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  ALWAYS_EXCLUDED_REPLAY_FIELDS,
  DEFAULT_REPLAY_POLICY,
  REPLAY_CONTENT_KINDS,
  REPLAY_DENIALS,
  REPLAY_VARIANTS,
  SessionReplayController,
  TELEMETRY_INVENTORIES,
  sessionReplay,
  type ReplayCandidate,
  type ReplayCaptureSink,
  type ReplayDenial,
  type ReplayPolicy,
} from './index';

const here = __dirname;
const repoRoot = path.resolve(here, '../../../../..');
const backendPolicy = readFileSync(
  path.join(repoRoot, 'backend/src/session-replay/session-replay.policy.ts'),
  'utf8',
);

/** Extract the string literals of `export const NAME = ... [ ... ]`. */
function backendList(name: string): string[] {
  const match = new RegExp(
    `export const ${name}[^=]*=\\s*Object\\.freeze\\(\\[([\\s\\S]*?)\\]`,
  ).exec(backendPolicy);
  if (!match) throw new Error(`backend list ${name} not found`);
  return [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

const approved: ReplayPolicy = {
  killSwitch: false,
  approvedInventories: new Set(['SESSION_REPLAY']),
  allowlistedSurfaces: new Set(['WEB:/status']),
  excludedFields: new Set(),
  replayEventInventory: new Set(['page_view']),
  retentionDays: 7,
};
const granted = { consent: 'GRANTED' as const, providerAvailable: true };
const staticView: ReplayCandidate = {
  variant: 'WEB',
  surface: '/status',
  eventType: 'page_view',
  contentKind: 'STATIC',
  record: { title: 'Service status' },
};
const sink = (): ReplayCaptureSink & { sent: unknown[] } => {
  const sent: unknown[] = [];
  return { sent, send: (events) => sent.push(...events) };
};

afterEach(() => vi.restoreAllMocks());

describe('FR-019 vocabulary mirrors backend session-replay.policy.ts', () => {
  it.each([
    ['REPLAY_VARIANTS', REPLAY_VARIANTS],
    ['TELEMETRY_INVENTORIES', TELEMETRY_INVENTORIES],
    ['REPLAY_DENIALS', REPLAY_DENIALS],
    ['REPLAY_CONTENT_KINDS', REPLAY_CONTENT_KINDS],
    ['ALWAYS_EXCLUDED_REPLAY_FIELDS', ALWAYS_EXCLUDED_REPLAY_FIELDS],
  ])('%s has not drifted', (name, list) => {
    expect([...list]).toEqual(backendList(name));
  });
});

describe('FR-019 replay is default off on the web variant', () => {
  it('the default policy has the kill switch on and approves nothing', () => {
    expect(DEFAULT_REPLAY_POLICY.killSwitch).toBe(true);
    expect(DEFAULT_REPLAY_POLICY.approvedInventories.size).toBe(0);
    expect(DEFAULT_REPLAY_POLICY.allowlistedSurfaces.size).toBe(0);
    expect(DEFAULT_REPLAY_POLICY.replayEventInventory.size).toBe(0);
    expect(DEFAULT_REPLAY_POLICY.retentionDays).toBeNull();
  });

  it('the default controller captures nothing and makes no request', () => {
    globalThis.fetch ??= (() =>
      Promise.reject(new Error('no network'))) as typeof fetch;
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const result = sessionReplay.capture(staticView);
    expect(result).toMatchObject({ capture: false, reason: 'KILL_SWITCH' });
    expect(sessionReplay.queuedCount).toBe(0);
    expect(sessionReplay.flush()).toBe(0);
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('the module loads no replay SDK, no dynamic import and no transport', () => {
    const sources = readdirSync(here)
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
      .map((f) => readFileSync(path.join(here, f), 'utf8'));
    for (const source of sources) {
      expect(source).not.toMatch(/\bimport\s*\(/);
      expect(source).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket/);
      expect(source).not.toMatch(/rrweb|logrocket|fullstory|hotjar|replayIntegration|@sentry/i);
      expect(source).not.toMatch(/implements\s+ReplayCaptureSink/);
    }
  });

  it('no sink means provider unavailable even when everything else is approved', () => {
    const c = new SessionReplayController({ policy: approved, context: granted });
    expect(c.capture(staticView)).toMatchObject({
      capture: false,
      reason: 'PROVIDER_UNAVAILABLE',
    });
  });
});

const outsideAllowlist: [string, Partial<ReplayCandidate>, ReplayDenial][] = [
  ['excluded screen', { surface: '/grades' }, 'SURFACE_NOT_ALLOWLISTED'],
  ['native variant of a web surface', { variant: 'NATIVE' as const }, 'SURFACE_NOT_ALLOWLISTED'],
  ['input field', { contentKind: 'INPUT' as const }, 'CONTENT_EXCLUDED'],
  ['dynamic content', { contentKind: 'DYNAMIC_CONTENT' as const }, 'CONTENT_EXCLUDED'],
  ['accessibility input', { contentKind: 'ACCESSIBILITY_INPUT' as const }, 'CONTENT_EXCLUDED'],
  ['event outside the inventory', { eventType: 'click' }, 'EVENT_NOT_IN_INVENTORY'],
  ['excluded field', { record: { password: 'x' } }, 'SENSITIVE_CANARY'],
];

describe('FR-019 zero capture outside the allowlist', () => {
  it.each(outsideAllowlist)('%s is denied', (_label, override, reason) => {
    const s = sink();
    const c = new SessionReplayController({ policy: approved, context: granted, sink: s });
    expect(c.capture({ ...staticView, ...override })).toMatchObject({
      capture: false,
      reason,
    });
    expect(c.flush()).toBe(0);
    expect(s.sent).toHaveLength(0);
  });

  it('provider outage, consent withdrawal and kill switch each stop capture', () => {
    const c = new SessionReplayController({ policy: approved, context: granted, sink: sink() });
    c.setProviderAvailable(false);
    expect(c.capture(staticView)).toMatchObject({ reason: 'PROVIDER_UNAVAILABLE' });
    c.setProviderAvailable(true);
    c.withdrawConsent();
    expect(c.capture(staticView)).toMatchObject({ reason: 'NO_CONSENT' });
    c.grantConsent();
    c.kill();
    expect(c.capture(staticView)).toMatchObject({ reason: 'KILL_SWITCH' });
  });

  it('only static content on an allowlisted surface is captured', () => {
    const s = sink();
    const c = new SessionReplayController({ policy: approved, context: granted, sink: s });
    expect(c.capture(staticView)).toMatchObject({ capture: true, queued: true });
    expect(c.flush()).toBe(1);
    expect(s.sent).toHaveLength(1);
  });
});
