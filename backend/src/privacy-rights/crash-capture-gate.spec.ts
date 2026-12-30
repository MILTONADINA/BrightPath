import type { TelemetryInventory } from './telemetry-inventory.helper';

const U1 = '0b6f1f6e-2b0a-4c1e-9f55-0b4a6f0f2a11';
const U2 = '1c7f2f7e-3c1b-4d2e-8f66-1c5b7f1f3b22';
const inv: TelemetryInventory = {
  kind: 'CRASH',
  version: 1,
  status: 'APPROVED',
  approvalReceiptRef: 'receipt:crash:1',
  purpose: 'p',
  lawfulBasis: 'operation',
  approvedFields: [],
  retentionPolicyRef: 'policy',
  provider: 'sentry',
  residency: 'r',
  killSwitchKey: 'SENTRY_DSN',
  owner: 'o',
};

function load() {
  let mod!: typeof import('./crash-diagnostic.helper');
  jest.isolateModules(() => {
    mod = require('./crash-diagnostic.helper');
  });
  return mod;
}

function gate(
  mod: typeof import('./crash-diagnostic.helper'),
  env: Record<string, string | undefined> = { SENTRY_DSN: 'x' },
  inventories: readonly TelemetryInventory[] = [inv],
) {
  const count = jest.fn();
  return { g: new mod.CrashCaptureGate(inventories, count, () => env), count };
}

describe('CrashCaptureGate', () => {
  it('admits only with approved inventory and a present kill-switch key', () => {
    const m = load();
    expect(gate(m).g.crashAdmitted()).toBe(true);
    expect(gate(m, { SENTRY_DSN: '' }).g.crashAdmitted()).toBe(false);
    expect(gate(m, {}, []).g.crashAdmitted()).toBe(false);
  });

  it('filterEvent returns a minimised event and counts sent', () => {
    const m = load();
    const { g, count } = gate(m);
    const out = g.filterEvent({
      exception: { values: [{ type: 'TypeError', value: 'secret' }] },
      user: { id: U1 },
      transaction: `/students/${U2}`,
      tags: { requestId: U2 },
    });
    expect(out).not.toBeNull();
    expect(JSON.stringify(out)).not.toContain('secret');
    expect((out as any).transaction).toBe('/students/:id');
    expect(count).toHaveBeenCalledWith('sent', 1);
  });

  it('filterEvent refuses denied payload classes, withdrawn users and a killed inventory', () => {
    const m = load();
    const a = gate(m);
    expect(a.g.filterEvent({ extra: { grade_score: 1 } })).toBeNull();
    expect(a.count).toHaveBeenCalledWith('denied', 1);
    const b = gate(m);
    b.g.withdraw(U1);
    expect(b.g.filterEvent({ user: { id: U1 } })).toBeNull();
    expect(b.g.isWithdrawn(U1)).toBe(true);
    expect(b.g.isWithdrawn(U2)).toBe(false);
    expect(b.g.isWithdrawn(null)).toBe(false);
    expect(gate(m, {}).g.filterEvent({})).toBeNull();
  });

  it('toPending keeps names only and opaque ids', () => {
    const m = load();
    const p = gate(m).g.toPending(
      new Error('x'),
      { requestId: U2, grade: 'A' },
      U1,
    );
    expect(p.payloadFieldNames).toEqual(['requestId', 'grade']);
    expect(p.subjectId).toBe(U1);
    expect(p.requestId).toBe(U2);
    const q = gate(m).g.toPending(new Error('x'), undefined, 'not-uuid');
    expect(q).toMatchObject({
      payloadFieldNames: [],
      subjectId: null,
      requestId: null,
    });
  });

  it('hold bounds the queue and drops the oldest first', () => {
    const m = load();
    const { g } = gate(m);
    for (let i = 0; i < m.MAX_PENDING_CRASHES + 5; i++) {
      g.hold({
        exception: i,
        payloadFieldNames: [],
        subjectId: null,
        requestId: null,
      });
    }
    expect(g.pendingCount).toBe(m.MAX_PENDING_CRASHES);
    expect(g.takeReplay()[0].exception).toBe(5);
    expect(g.pendingCount).toBe(0);
  });

  it('sendAdmitted denies withdrawn subjects and counts it', () => {
    const m = load();
    const { g, count } = gate(m);
    const ok = g.toPending(new Error('x'), undefined, U1);
    expect(g.sendAdmitted(ok)).toBe(true);
    g.withdraw(U1);
    expect(g.sendAdmitted(ok)).toBe(false);
    expect(count).toHaveBeenCalledWith('denied', 1);
  });

  it('withdraw drops only the subject queued crashes and counts them', () => {
    const m = load();
    const { g, count } = gate(m);
    g.hold(g.toPending('a', undefined, U1));
    g.hold(g.toPending('b', undefined, U2));
    g.hold(g.toPending('c', undefined, U1));
    expect(g.withdraw(U1)).toBe(2);
    expect(count).toHaveBeenCalledWith('dropped', 2);
    expect(g.takeReplay().map((x) => x.exception)).toEqual(['b']);
    // already-withdrawn id again: nothing queued, nothing counted
    expect(g.withdraw(U1)).toBe(0);
  });

  it('withdraw with a non-opaque id fails closed and drops the whole queue', () => {
    const m = load();
    const { g } = gate(m);
    g.hold(g.toPending('a', undefined, U2));
    g.hold(g.toPending('b', undefined, undefined));
    expect(g.withdraw('not-a-uuid')).toBe(2);
    expect(g.pendingCount).toBe(0);
  });

  it('overflowing the withdrawn cache fails closed for every subject', () => {
    const m = load();
    const { g } = gate(m);
    for (let i = 0; i < m.MAX_WITHDRAWN_SUBJECTS; i++) {
      const hex = i.toString(16).padStart(12, '0');
      g.withdraw(`00000000-0000-4000-8000-${hex}`);
    }
    expect(g.isWithdrawn(U2)).toBe(false);
    g.hold(g.toPending('q', undefined, U2));
    expect(g.withdraw(U1)).toBe(1);
    expect(g.isWithdrawn(U2)).toBe(true);
    g.hold(g.toPending('later', undefined, U2));
    expect(g.takeReplay()).toEqual([]);
    expect(g.filterEvent({})).toBeNull();
  });

  it('sentryPayloadFieldNames lists extra, tag and request data keys only', () => {
    const m = load();
    expect(
      m.sentryPayloadFieldNames({
        extra: { a: 1 },
        tags: { b: 2 },
        request: { data: { c: 3 } },
      }),
    ).toEqual(['a', 'b', 'c']);
    expect(m.sentryPayloadFieldNames({ extra: [1], tags: 'x' })).toEqual([]);
  });

  it('crashDiagnosticFromSentryEvent rebuilds the diagnostic view', () => {
    const m = load();
    const d = m.crashDiagnosticFromSentryEvent({
      exception: {
        values: [
          {
            type: 'TypeError',
            stacktrace: {
              frames: [
                { filename: 'a.js', function: 'f', lineno: 1, colno: 2 },
              ],
            },
          },
        ],
      },
      transaction: '/x',
      release: 'abcdef1',
      user: { id: U1 },
    });
    expect(d).toMatchObject({
      exceptionClass: 'TypeError',
      routeTemplate: '/x',
      releaseSha: 'abcdef1',
      opaqueIds: { userId: U1 },
    });
    expect(d.frames).toHaveLength(1);
    expect(m.crashDiagnosticFromSentryEvent({})).toMatchObject({
      exceptionClass: 'Error',
      frames: [],
      routeTemplate: null,
      releaseSha: null,
      opaqueIds: {},
    });
  });

  it('opaqueId and dropWithdrawnSubjectCrashes', () => {
    const m = load();
    expect(m.opaqueId(U1)).toBe(U1);
    expect(m.opaqueId(5)).toBeNull();
    const q = [
      { exception: 1, payloadFieldNames: [], subjectId: U1, requestId: null },
      { exception: 2, payloadFieldNames: [], subjectId: U2, requestId: null },
    ];
    const r = m.dropWithdrawnSubjectCrashes(q, U1);
    expect(r.dropped).toBe(1);
    expect(r.kept.map((x) => x.exception)).toEqual([2]);
  });

  it('default env reader uses process.env', () => {
    const m = load();
    const g = new m.CrashCaptureGate([inv], jest.fn());
    const prev = process.env.SENTRY_DSN;
    process.env.SENTRY_DSN = 'dsn';
    expect(g.crashAdmitted()).toBe(true);
    delete process.env.SENTRY_DSN;
    expect(g.crashAdmitted()).toBe(false);
    if (prev !== undefined) process.env.SENTRY_DSN = prev;
  });
});
