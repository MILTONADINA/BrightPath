// INV-VERIFY-024-TOPOLOGY: Verifies the portal replay allowlist and canaries mirror the backend-published session-replay contract module.
/**
 * FR-020 (BP-SESSION-REPLAY-CAPTURE-001; ACs BP-SESSION-REPLAY-CAPTURE-AC-001,
 * BP-BLUEPRINT-0433-R04-AC-001, -0455-R04-AC-001, -0456-R03-AC-001): replay
 * captures only an allowlisted surface under its own inventory, retention and
 * kill switch; counters never enable crash payloads or replay; canaries are
 * denied; withdrawal stops queued replay. Canary patterns mirror the backend.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  CANARY_PATTERNS,
  DEFAULT_REPLAY_POLICY,
  REPLAY_PRIVACY_SIGNALS,
  SessionReplayController,
  containsSensitiveCanary,
  inventoryEnabled,
  type ReplayCandidate,
  type ReplayCaptureSink,
  type ReplayPolicy,
  type ReplaySignalDetail,
} from './index';

const backendPolicy = readFileSync(
  path.resolve(
    __dirname,
    '../../../../../backend/src/session-replay/session-replay.policy.ts',
  ),
  'utf8',
);

const approved: ReplayPolicy = {
  killSwitch: false,
  approvedInventories: new Set(['SESSION_REPLAY']),
  allowlistedSurfaces: new Set(['WEB:/status']),
  excludedFields: new Set(['nickname']),
  replayEventInventory: new Set(['page_view']),
  retentionDays: 7,
};
const granted = { consent: 'GRANTED' as const, providerAvailable: true };
const view: ReplayCandidate = {
  variant: 'WEB',
  surface: '/status',
  eventType: 'page_view',
  contentKind: 'STATIC',
  record: { title: 'Service status' },
};

function harness(policy: ReplayPolicy = approved) {
  const sent: unknown[] = [];
  const signals: ReplaySignalDetail[] = [];
  const sink: ReplayCaptureSink = { send: (events) => sent.push(...events) };
  const controller = new SessionReplayController({
    policy,
    context: granted,
    sink,
    onSignal: (detail) => signals.push(detail),
  });
  return { controller, sent, signals };
}

describe('FR-020 canary patterns mirror the backend', () => {
  it('every backend CANARY_PATTERNS source appears in the portal copy, in order', () => {
    const block = /export const CANARY_PATTERNS[^=]*=\s*\[([\s\S]*?)\n\];/.exec(
      backendPolicy,
    );
    expect(block).not.toBeNull();
    const backendSources = block![1]
      .split('\n')
      .map((line) => line.trim().replace(/,\s*(\/\/.*)?$/, ''))
      .filter((line) => line.startsWith('/'))
      .map((line) => line.slice(1, line.lastIndexOf('/')));
    // Non-vacuous: the parsed block is the backend module's exported list.
    expect(backendPolicy).toMatch(/export const CANARY_PATTERNS: readonly RegExp\[\] = \[/);
    expect(backendSources.length).toBeGreaterThan(0);
    expect(CANARY_PATTERNS.map((p) => p.source)).toEqual(backendSources);
  });
});

describe('FR-020 inventories are independent', () => {
  it('approving operational latency counters never enables crash payloads or replay', () => {
    const counters: ReplayPolicy = {
      ...DEFAULT_REPLAY_POLICY,
      killSwitch: false,
      approvedInventories: new Set(['OPERATIONAL_COUNTERS']),
    };
    expect(inventoryEnabled(counters, 'OPERATIONAL_COUNTERS')).toBe(true);
    expect(inventoryEnabled(counters, 'CRASH_DIAGNOSTICS', true)).toBe(false);
    expect(inventoryEnabled(counters, 'SESSION_REPLAY')).toBe(false);
    const { controller, signals } = harness(counters);
    expect(controller.requestInventory('SESSION_REPLAY')).toBe(false);
    expect(controller.requestInventory('CRASH_DIAGNOSTICS')).toBe(false);
    expect(signals.map((s) => [s.signal, s.action])).toEqual([
      [REPLAY_PRIVACY_SIGNALS.CAPTURE_DENIED, 'ENABLE_REFUSED'],
      [REPLAY_PRIVACY_SIGNALS.CAPTURE_DENIED, 'ENABLE_REFUSED'],
    ]);
    expect(controller.capture(view)).toMatchObject({ reason: 'NOT_APPROVED' });
  });

  it('replay needs its own retention value', () => {
    const { controller } = harness({ ...approved, retentionDays: null });
    expect(controller.capture(view)).toMatchObject({ reason: 'NO_RETENTION' });
    expect(harness({ ...approved, retentionDays: 0 }).controller.capture(view))
      .toMatchObject({ reason: 'NO_RETENTION' });
  });

  it('a non-inventory event emits event_schema_denied without the event name', () => {
    const { controller, signals } = harness();
    controller.capture({ ...view, eventType: 'secret_event_name' });
    expect(signals).toHaveLength(1);
    expect(signals[0].signal).toBe(REPLAY_PRIVACY_SIGNALS.EVENT_SCHEMA_DENIED);
    expect(JSON.stringify(signals)).not.toContain('secret_event_name');
  });
});

describe('FR-020 canaries and withdrawal', () => {
  const jwt = ['ey', 'JhbGciOiJIUzI1NiJ9', '.', 'ey', 'JzdWIiOiIxMjM0NTY3ODkwIn0', '.', 'c2lnbmF0dXJlLXZhbHVl'].join('');
  const canaries: [string, Record<string, string>][] = [
    ['grade', { grade: 'A-' }],
    ['grade text', { note: 'student grade: 87' }],
    ['health', { note: 'diagnosis: asthma' }],
    ['health field', { allergy: 'peanut' }],
    ['device fingerprint', { device_fingerprint: 'abc' }],
    ['source map', { src: '//# sourceMappingURL=main.js.map' }],
    ['provider jwt', { value: jwt }],
    ['session cookie', { header: 'Cookie: __Host-bp_session=abc' }],
  ];
  it.each(canaries)('%s canary is denied with external_disclosure_denied and no payload', (_l, record) => {
    expect(containsSensitiveCanary(record)).toBe(true);
    const { controller, sent, signals } = harness();
    expect(controller.capture({ ...view, record })).toMatchObject({
      capture: false,
      reason: 'SENSITIVE_CANARY',
    });
    expect(controller.flush()).toBe(0);
    expect(sent).toHaveLength(0);
    expect(signals[0].signal).toBe(REPLAY_PRIVACY_SIGNALS.EXTERNAL_DISCLOSURE_DENIED);
    const serialized = JSON.stringify(signals);
    for (const value of Object.values(record)) expect(serialized).not.toContain(value);
  });

  it('withdrawing consent with queued replay drops it immediately', () => {
    const { controller, sent } = harness();
    controller.capture(view);
    controller.capture(view);
    expect(controller.queuedCount).toBe(2);
    controller.withdrawConsent();
    expect(controller.queuedCount).toBe(0);
    expect(controller.flush()).toBe(0);
    expect(sent).toHaveLength(0);
  });

  it('kill switch drops queued replay; outage at flush sends nothing', () => {
    const killed = harness();
    killed.controller.capture(view);
    killed.controller.kill();
    expect(killed.controller.queuedCount).toBe(0);
    const outage = harness();
    outage.controller.capture(view);
    outage.controller.setProviderAvailable(false);
    expect(outage.controller.flush()).toBe(0);
    expect(outage.sent).toHaveLength(0);
  });

  it('policy-excluded fields are redacted from an admitted event', () => {
    const { controller, sent } = harness();
    controller.capture({ ...view, record: { title: 'ok', nickname: 'Ama' } });
    controller.flush();
    expect(sent).toEqual([expect.objectContaining({ record: { title: 'ok' } })]);
  });
});
