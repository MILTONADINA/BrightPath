import {
  AnalyticsCollectionState,
  AnalyticsEventInventoryEntry,
  eventAllowed,
  lmsAggregateVisible,
  replayQueuedEvents,
} from './analytics-event-policy.helper';
import { TelemetryInventory } from './telemetry-inventory.helper';
import { TELEMETRY_RELEASE_MANIFEST } from './telemetry-release-manifest';

const analyticsInventory: TelemetryInventory = {
  kind: 'ANALYTICS',
  version: 2,
  status: 'APPROVED',
  approvalReceiptRef: 'receipt:analytics:2',
  purpose: 'improve onboarding',
  lawfulBasis: 'consent',
  approvedFields: ['step'],
  retentionPolicyRef: 'policy:analytics:v1',
  provider: 'sandbox',
  residency: 'region',
  killSwitchKey: 'ANALYTICS_KEY',
  owner: 'product',
};

const onboarding: AnalyticsEventInventoryEntry = {
  eventName: 'onboarding_step_completed',
  version: 1,
  category: 'PRODUCT',
  purpose: 'improve onboarding',
  lawfulBasis: { kind: 'CONSENT' },
  minimumFields: ['step'],
  subjectAudience: 'adult staff',
  retentionPolicyRef: 'policy:analytics:v1',
  offlineBehaviour: 'DROP',
  aggregationThreshold: 10,
  killSwitchActive: false,
};

const lmsEntry: AnalyticsEventInventoryEntry = {
  ...onboarding,
  eventName: 'lms_lesson_opened',
  category: 'LMS',
  minimumFields: ['lesson_template'],
  offlineBehaviour: 'QUEUE',
};

function state(
  over: Partial<AnalyticsCollectionState> = {},
): AnalyticsCollectionState {
  return {
    inventories: [analyticsInventory],
    presentKeys: new Set(['ANALYTICS_KEY']),
    events: [onboarding, lmsEntry],
    subject: { consent: 'GRANTED', isMinor: false, deleted: false },
    offline: false,
    providerAvailable: true,
    ...over,
  };
}

const canaryEvent = {
  eventName: 'onboarding_step_completed',
  fields: {
    step: 'profile',
    email: 'canary@example.com',
    user_id: 'CANARY-ID',
  },
};

describe('FR-004 only an approved, versioned event inventory may collect', () => {
  it('collects the inventoried event with only its minimum fields', () => {
    const v = eventAllowed(canaryEvent, state());
    expect(v).toEqual({
      allowed: true,
      entry: onboarding,
      fields: { step: 'profile' },
    });
  });
  it('the release manifest has no analytics inventory, so nothing is collected', () => {
    const v = eventAllowed(
      canaryEvent,
      state({ inventories: TELEMETRY_RELEASE_MANIFEST }),
    );
    expect(v).toEqual({ allowed: false, code: 'ANALYTICS.INVENTORY.MISSING' });
  });
  it('an uninventoried event is denied and the kill switch stops collection', () => {
    expect(eventAllowed({ eventName: 'x', fields: {} }, state())).toMatchObject(
      {
        code: 'ANALYTICS.EVENT.NOT_INVENTORIED',
      },
    );
    expect(
      eventAllowed(canaryEvent, state({ presentKeys: new Set() })),
    ).toMatchObject({
      code: 'ANALYTICS.INVENTORY.KILLED',
    });
    expect(
      eventAllowed(
        canaryEvent,
        state({ events: [{ ...onboarding, killSwitchActive: true }] }),
      ),
    ).toMatchObject({ code: 'ANALYTICS.EVENT.KILLED' });
  });
});

describe('FR-005 / US-83.3 disabled, withdrawn, minor, offline, outage and deleted cases', () => {
  it.each([
    [
      'consent withdrawn',
      state({
        subject: { consent: 'WITHDRAWN', isMinor: false, deleted: false },
      }),
      'ANALYTICS.CONSENT.WITHDRAWN',
    ],
    [
      'consent absent',
      state({ subject: { consent: 'ABSENT', isMinor: false, deleted: false } }),
      'ANALYTICS.CONSENT.ABSENT',
    ],
    [
      'minor',
      state({ subject: { consent: 'GRANTED', isMinor: true, deleted: false } }),
      'ANALYTICS.SUBJECT.MINOR',
    ],
    [
      'unknown age',
      state({ subject: { consent: 'GRANTED', isMinor: null, deleted: false } }),
      'ANALYTICS.SUBJECT.MINOR',
    ],
    [
      'subject deleted',
      state({ subject: { consent: 'GRANTED', isMinor: false, deleted: true } }),
      'ANALYTICS.SUBJECT.DELETED',
    ],
    [
      'offline with DROP',
      state({ offline: true }),
      'ANALYTICS.OFFLINE.DROPPED',
    ],
    [
      'provider outage',
      state({ providerAvailable: false }),
      'ANALYTICS.PROVIDER.UNAVAILABLE',
    ],
  ])('%s emits nothing', (_label, s, code) => {
    expect(eventAllowed(canaryEvent, s)).toEqual({ allowed: false, code });
  });

  it('withdrawal drops the whole queue immediately on replay', () => {
    const queue = [{ event: canaryEvent, enqueuedAt: new Date() }];
    const s = state({
      subject: { consent: 'WITHDRAWN', isMinor: false, deleted: false },
    });
    expect(replayQueuedEvents(queue, s)).toEqual({ send: [], dropped: 1 });
  });
  it('replay re-evaluates against the inventory, not an SDK default', () => {
    const queue = [
      { event: canaryEvent, enqueuedAt: new Date() },
      {
        event: { eventName: 'sdk_auto_pageview', fields: {} },
        enqueuedAt: new Date(),
      },
    ];
    const r = replayQueuedEvents(queue, state());
    expect(r.send).toHaveLength(1);
    expect(r.dropped).toBe(1);
  });
});

describe('FR-006 grade, health, fingerprint and source-map canaries are denied', () => {
  it.each([
    [{ step: 'x', grade_value: 'A' }],
    [{ step: 'x', health_note: 'asthma' }],
    [{ step: 'x', device_fingerprint: 'abc' }],
    [{ step: 'x', source_map: 'main.js.map' }],
    [{ step: 'x', is_rooted: true }],
  ])('denies %j', (fields) => {
    expect(
      eventAllowed({ eventName: onboarding.eventName, fields }, state()),
    ).toEqual({
      allowed: false,
      code: 'ANALYTICS.DATA_CLASS.DENIED',
    });
  });
  it('a producer-tagged class is denied even with a neutral field name', () => {
    const v = eventAllowed(
      {
        eventName: onboarding.eventName,
        fields: { step: 'x' },
        dataClasses: ['PAYMENT'],
      },
      state(),
    );
    expect(v).toMatchObject({ code: 'ANALYTICS.DATA_CLASS.DENIED' });
  });
  it('LMS activity needs its exact inventory and respects the minimum cohort', () => {
    const lmsEvent = {
      eventName: 'lms_lesson_opened',
      fields: { lesson_template: 't1' },
    };
    expect(
      eventAllowed(lmsEvent, state({ events: [onboarding] })),
    ).toMatchObject({
      code: 'ANALYTICS.EVENT.NOT_INVENTORIED',
    });
    expect(eventAllowed(lmsEvent, state()).allowed).toBe(true);
    expect(lmsAggregateVisible(lmsEntry, 9)).toBe(false);
    expect(lmsAggregateVisible(lmsEntry, 10)).toBe(true);
    const withdrawn = state({
      subject: { consent: 'WITHDRAWN', isMinor: false, deleted: false },
    });
    expect(eventAllowed(lmsEvent, withdrawn).allowed).toBe(false);
  });
});
