import { Logger } from '@nestjs/common';
import {
  UNKNOWN_ANALYTICS_SUBJECT,
  admitAnalyticsEvent,
  assertAnalyticsCollectionAdmitted,
  replayAnalyticsQueue,
} from './analytics-collection-gate.helper';
import type { AnalyticsEventInventoryEntry } from './analytics-event-policy.helper';
import type { TelemetryInventory } from './telemetry-inventory.helper';

const inventory: TelemetryInventory = {
  kind: 'ANALYTICS',
  version: 1,
  status: 'APPROVED',
  approvalReceiptRef: 'r1',
  purpose: 'p',
  lawfulBasis: 'consent',
  approvedFields: [],
  retentionPolicyRef: 'ret',
  provider: 'x',
  residency: 'r',
  killSwitchKey: 'ANALYTICS_KEY',
  owner: 'o',
};
const entry: AnalyticsEventInventoryEntry = {
  eventName: 'page_view',
  version: 1,
  category: 'PRODUCT',
  purpose: 'p',
  lawfulBasis: { kind: 'CONSENT' },
  minimumFields: ['route'],
  subjectAudience: 'adult',
  retentionPolicyRef: 'ret',
  offlineBehaviour: 'DROP',
  aggregationThreshold: 0,
  killSwitchActive: false,
};
const src = {
  env: { ANALYTICS_KEY: 'k' },
  inventories: [inventory],
  events: [entry],
};
const adult = {
  subject: { consent: 'GRANTED' as const, isMinor: false, deleted: false },
  providerAvailable: true,
};
const event = { eventName: 'page_view', fields: { route: '/a', ssn: 'x' } };

let log: jest.SpyInstance;
beforeEach(() => {
  log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
});
afterEach(() => log.mockRestore());

describe('admitAnalyticsEvent', () => {
  it('allows an inventoried event for a consenting adult and keeps only the minimum fields, logging nothing', () => {
    const v = admitAnalyticsEvent(event, adult, src);
    expect(v).toMatchObject({ allowed: true, fields: { route: '/a' } });
    expect((v as { fields: object }).fields).not.toHaveProperty('ssn');
    expect(log).not.toHaveBeenCalled();
  });

  it('refuses with a bounded denial log line (reason only, no payload)', () => {
    const v = admitAnalyticsEvent(
      event,
      { ...adult, subject: { ...adult.subject, consent: 'WITHDRAWN' } },
      src,
    );
    expect(v).toEqual({ allowed: false, code: 'ANALYTICS.CONSENT.WITHDRAWN' });
    expect(JSON.parse(log.mock.calls[0][0])).toEqual({
      metric: 'analytics_events_denied_total',
      reason: 'ANALYTICS.CONSENT.WITHDRAWN',
    });
  });

  it('treats unknown subject, missing context and a killed key as denials (fail closed)', () => {
    expect(
      admitAnalyticsEvent(event, { subject: UNKNOWN_ANALYTICS_SUBJECT }, src),
    ).toMatchObject({ allowed: false, code: 'ANALYTICS.SUBJECT.MINOR' });
    expect(
      admitAnalyticsEvent(event, { subject: adult.subject }, src),
    ).toMatchObject({ code: 'ANALYTICS.PROVIDER.UNAVAILABLE' });
    expect(
      admitAnalyticsEvent(event, adult, { ...src, env: {} }),
    ).toMatchObject({ code: 'ANALYTICS.INVENTORY.KILLED' });
    expect(
      admitAnalyticsEvent({ eventName: 'other', fields: {} }, adult, src),
    ).toMatchObject({ code: 'ANALYTICS.EVENT.NOT_INVENTORIED' });
  });

  it('defaults to the release manifest, which admits nothing today', () => {
    expect(admitAnalyticsEvent(event, adult, { env: {} })).toMatchObject({
      allowed: false,
    });
    expect(admitAnalyticsEvent(event, adult)).toMatchObject({ allowed: false });
  });

  it('offline: DROP events are dropped while online events need the provider', () => {
    expect(
      admitAnalyticsEvent(event, { ...adult, offline: true }, src),
    ).toMatchObject({ code: 'ANALYTICS.OFFLINE.DROPPED' });
  });
});

describe('replayAnalyticsQueue', () => {
  const queued = (name: string) => ({
    event: { eventName: name, fields: { route: '/a' } },
    enqueuedAt: new Date(),
  });

  it('re-evaluates each queued event against current state', () => {
    const queue = [queued('page_view'), queued('other')];
    const out = replayAnalyticsQueue(queue, { ...adult, offline: true }, src);
    expect(out.send.map((q) => q.event.eventName)).toEqual(['page_view']);
    expect(out.dropped).toBe(1);
  });

  it('a withdrawal drops the whole queue', () => {
    const queue = [queued('page_view'), queued('page_view')];
    expect(
      replayAnalyticsQueue(
        queue,
        { ...adult, subject: { ...adult.subject, consent: 'WITHDRAWN' } },
        src,
      ),
    ).toEqual({ send: [], dropped: 2 });
  });

  it('uses the manifest defaults when no sources are given', () => {
    expect(replayAnalyticsQueue([queued('page_view')], adult).dropped).toBe(1);
  });
});

describe('assertAnalyticsCollectionAdmitted', () => {
  it('refuses with the disabled-operation error when no approved ANALYTICS inventory exists', () => {
    expect(() => assertAnalyticsCollectionAdmitted({}, event)).toThrow(
      'This operation is not enabled in this release',
    );
    expect(() => assertAnalyticsCollectionAdmitted({})).toThrow(
      'This operation is not enabled in this release',
    );
  });
});

describe('assertAnalyticsCollectionAdmitted with an approved manifest inventory', () => {
  const load = () => {
    let mod!: typeof import('./analytics-collection-gate.helper');
    jest.isolateModules(() => {
      jest.doMock('./telemetry-release-manifest', () => ({
        TELEMETRY_RELEASE_MANIFEST: [inventory],
        ANALYTICS_EVENT_INVENTORY: [entry],
        presentTelemetryKeys: (env: Record<string, string | undefined>) =>
          new Set(env.ANALYTICS_KEY ? ['ANALYTICS_KEY'] : []),
      }));
      mod = require('./analytics-collection-gate.helper');
    });
    return mod;
  };
  afterEach(() => jest.dontMock('./telemetry-release-manifest'));

  it('returns the event verdict instead of throwing once admitted, and still refuses without an event', () => {
    const m = load();
    const out = m.assertAnalyticsCollectionAdmitted(
      { ANALYTICS_KEY: 'k' },
      event,
      adult,
    );
    expect(out).toMatchObject({ allowed: true, fields: { route: '/a' } });
    expect(
      m.assertAnalyticsCollectionAdmitted({ ANALYTICS_KEY: 'k' }, event),
    ).toMatchObject({ allowed: false, code: 'ANALYTICS.SUBJECT.MINOR' });
    expect(() =>
      m.assertAnalyticsCollectionAdmitted({ ANALYTICS_KEY: 'k' }),
    ).toThrow('not enabled');
  });

  it('is disabled again when the provider key is removed (kill switch)', () => {
    expect(() =>
      load().assertAnalyticsCollectionAdmitted({}, event, adult),
    ).toThrow('not enabled');
  });
});
