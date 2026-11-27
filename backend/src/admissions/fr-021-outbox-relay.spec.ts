import { Logger } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import {
  ADMISSIONS_NOTIFICATION_CHANNELS,
  AdmissionsChannelResult,
  AdmissionsNoticeDelivery,
  AdmissionsNotificationChannelAdapter,
  DisabledAdmissionsNotificationChannel,
} from './admissions-notification-channel.adapter';
import { AdmissionsOutboxRelayCronController } from './admissions-outbox-relay-cron.controller';
import { MAX_ATTEMPTS } from './admissions-outbox-relay-helper';
import { AdmissionsOutboxRelayModule } from './admissions-outbox-relay.module';
import { AdmissionsOutboxRelayService } from './admissions-outbox-relay.service';
import {
  ADMISSIONS_ROW_KEY,
  AdmissionsReleaseGuard,
} from './admissions-release.guard';
import { isAdmissionsRowAdmitted } from './admissions-release-profile';
import {
  deliveryAttemptsDelegate,
  matchesWhere,
  outboxDelegate,
} from './testing/admissions-outbox-test-double';

// FR-021 (BP-CAND-0200) notice relay with the FR-004 notification-failure rule:
// delivery is external work recorded truthfully per channel and per attempt; a
// failure is retried without issuing another decision and never changes the
// decision (only its notice_state). The real relay service runs over an
// in-memory double that honours tenant/school predicates, the compare-and-set on
// attempts and transaction rollback.

type Row = Record<string, unknown>;

const TENANT = '10000000-0000-0000-0000-0000000f2101';
const SCHOOL = '20000000-0000-0000-0000-0000000f2101';
const APPLICATION = '30000000-0000-0000-0000-0000000f2101';
const DECISION = '40000000-0000-0000-0000-0000000f2101';
const OFFER_V1 = '50000000-0000-0000-0000-0000000f2101';
const OFFER_V2 = '50000000-0000-0000-0000-0000000f2102';
const NOW = new Date('2026-11-12T09:00:00Z');

function outboxRow(over: Row = {}): Row {
  return {
    id: `outbox-${Math.random().toString(16).slice(2, 10)}`,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    event_type: 'ADMISSION_DECISION_RECORDED',
    aggregate_type: 'AdmissionDecision',
    aggregate_id: DECISION,
    payload: { outcome: 'REJECT', decision_version: 1 },
    delivery_state: 'PENDING',
    attempts: 0,
    delivered_at: null,
    ...over,
  };
}

function build(seed: { outbox?: Row[]; offers?: Row[]; decisions?: Row[] }) {
  const tables: Record<string, Row[]> = {
    admission_outbox: seed.outbox ?? [outboxRow({ id: 'outbox-decision' })],
    admission_notice_delivery_attempts: [],
    admission_decisions: seed.decisions ?? [
      {
        id: DECISION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: APPLICATION,
        outcome: 'REJECT',
        reasons: ['Does not meet published criterion 3.2'],
        decision_version: 1,
        notice_state: 'PENDING',
      },
    ],
    admission_offers: seed.offers ?? [],
  };
  const outbox = outboxDelegate(() => tables.admission_outbox);
  const prisma: Row = {
    admission_outbox: { ...outbox, updateMany: jest.fn(outbox.updateMany) },
    admission_notice_delivery_attempts: deliveryAttemptsDelegate(
      () => tables.admission_notice_delivery_attempts,
    ),
    admission_decisions: {
      findFirst: async (args: { where?: Row }) =>
        tables.admission_decisions.find((row) =>
          matchesWhere(row, args.where),
        ) ?? null,
      updateMany: jest.fn(async (args: { where?: Row; data: Row }) => {
        const targets = tables.admission_decisions.filter((row) =>
          matchesWhere(row, args.where),
        );
        for (const row of targets) Object.assign(row, args.data);
        return { count: targets.length };
      }),
    },
    admission_offers: {
      findFirst: async (args: { where?: Row; orderBy?: Row }) => {
        const found = tables.admission_offers.filter((row) =>
          matchesWhere(row, args.where),
        );
        if (args.orderBy?.offer_version === 'desc') {
          found.sort(
            (a, b) => Number(b.offer_version) - Number(a.offer_version),
          );
        }
        return found[0] ?? null;
      },
    },
    tenants: {
      findUnique: async () => ({ timezone: 'Africa/Lagos' }),
    },
  };
  prisma.$transaction = async <T>(fn: (tx: unknown) => Promise<T>) => {
    const snapshot = structuredClone(tables);
    try {
      return await fn(prisma);
    } catch (error) {
      for (const name of Object.keys(tables)) {
        tables[name].splice(0, tables[name].length, ...snapshot[name]);
      }
      throw error;
    }
  };
  return { prisma, tables };
}

function scripted(
  name: string,
  results: Array<AdmissionsChannelResult | Error>,
): AdmissionsNotificationChannelAdapter & { deliver: jest.Mock } {
  return {
    channel: name,
    deliver: jest.fn(async () => {
      const next = results.shift();
      if (!next) throw new Error('no scripted result');
      if (next instanceof Error) throw next;
      return next;
    }),
  };
}

function relay(
  double: ReturnType<typeof build>,
  channels: AdmissionsNotificationChannelAdapter[],
) {
  return new AdmissionsOutboxRelayService(double.prisma as never, channels);
}

const DELIVERED: AdmissionsChannelResult = {
  outcome: 'DELIVERED',
  failure_code: null,
};

describe('FR-021 admissions notice relay over admission_outbox', () => {
  afterEach(() => jest.restoreAllMocks());

  it('the only bound channel is disabled and records a truthful FAILED attempt without changing the decision', async () => {
    const providers = Reflect.getMetadata(
      'providers',
      AdmissionsOutboxRelayModule,
    ) as Array<{ provide?: unknown; useFactory?: () => unknown }>;
    const binding = providers.find(
      (entry) => entry.provide === ADMISSIONS_NOTIFICATION_CHANNELS,
    );
    const bound =
      binding?.useFactory?.() as AdmissionsNotificationChannelAdapter[];
    expect(bound).toHaveLength(1);
    expect(bound[0]).toBeInstanceOf(DisabledAdmissionsNotificationChannel);

    const double = build({});
    const before = { ...double.tables.admission_decisions[0] };
    const summary = await relay(double, bound).sweep(NOW);

    expect(summary).toEqual({
      examined: 1,
      delivered: 0,
      failed: 1,
      indeterminate: 0,
      skipped: 0,
    });
    expect(double.tables.admission_outbox[0]).toMatchObject({
      delivery_state: 'FAILED',
      attempts: 1,
      delivered_at: null,
    });
    expect(double.tables.admission_notice_delivery_attempts).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        outbox_id: 'outbox-decision',
        attempt_no: 1,
        channel: 'DISABLED',
        outcome: 'FAILED',
        failure_code: 'CHANNEL_DISABLED',
        attempted_at: NOW,
      }),
    ]);
    // Only notice_state moved; outcome, reasons and version are untouched.
    expect(double.tables.admission_decisions).toEqual([
      { ...before, notice_state: 'FAILED' },
    ]);
  });

  it('retries a failed channel with the same delivery key and never resends a delivered channel', async () => {
    const double = build({});
    const sms = scripted('SMS_SANDBOX', [DELIVERED]);
    const push = scripted('PUSH_SANDBOX', [
      { outcome: 'FAILED', failure_code: 'RECIPIENT_UNREACHABLE' },
      DELIVERED,
    ]);
    const service = relay(double, [sms, push]);

    await service.sweep(NOW);
    expect(double.tables.admission_outbox[0]).toMatchObject({
      delivery_state: 'FAILED',
      attempts: 1,
    });
    expect(double.tables.admission_decisions[0].notice_state).toBe('FAILED');

    const later = new Date(NOW.getTime() + 3600_000);
    await service.sweep(later);
    expect(sms.deliver).toHaveBeenCalledTimes(1);
    expect(push.deliver).toHaveBeenCalledTimes(2);
    const keys = push.deliver.mock.calls.map(
      ([delivery]: [AdmissionsNoticeDelivery]) => delivery.delivery_key,
    );
    expect(keys).toEqual(['outbox-decision', 'outbox-decision']);
    expect(
      push.deliver.mock.calls.map(
        ([delivery]: [AdmissionsNoticeDelivery]) => delivery.attempt_no,
      ),
    ).toEqual([1, 2]);

    expect(double.tables.admission_outbox[0]).toMatchObject({
      delivery_state: 'DELIVERED',
      attempts: 2,
      delivered_at: later,
    });
    expect(double.tables.admission_decisions).toHaveLength(1);
    expect(double.tables.admission_decisions[0]).toMatchObject({
      outcome: 'REJECT',
      decision_version: 1,
      notice_state: 'DELIVERED',
    });
    expect(
      double.tables.admission_notice_delivery_attempts.map((row) => [
        row.attempt_no,
        row.channel,
        row.outcome,
      ]),
    ).toEqual([
      [1, 'SMS_SANDBOX', 'DELIVERED'],
      [1, 'PUSH_SANDBOX', 'FAILED'],
      [2, 'PUSH_SANDBOX', 'DELIVERED'],
    ]);

    // A delivered fact is never swept again.
    expect((await service.sweep(later)).examined).toBe(0);
  });

  it('an adapter error is INDETERMINATE (never delivered, never failed) and leaves notice_state PENDING', async () => {
    const double = build({});
    const flaky = scripted('SANDBOX', [new Error('socket hang up'), DELIVERED]);
    const service = relay(double, [flaky]);

    expect((await service.sweep(NOW)).indeterminate).toBe(1);
    expect(double.tables.admission_outbox[0]).toMatchObject({
      delivery_state: 'INDETERMINATE',
      attempts: 1,
    });
    expect(double.tables.admission_notice_delivery_attempts[0]).toMatchObject({
      outcome: 'INDETERMINATE',
      failure_code: 'ADAPTER_ERROR',
    });
    expect(double.tables.admission_decisions[0].notice_state).toBe('PENDING');

    expect((await service.sweep(NOW)).delivered).toBe(1);
    expect(double.tables.admission_decisions[0].notice_state).toBe('DELIVERED');
  });

  it('a slower duplicate relay loses the attempt claim and delivers nothing', async () => {
    const double = build({});
    const channel = scripted('SANDBOX', [DELIVERED]);
    const service = relay(double, [channel]);
    const stale = { ...double.tables.admission_outbox[0] } as never;

    await expect(service.relayOne(stale, NOW)).resolves.toBe('DELIVERED');
    await expect(service.relayOne(stale, NOW)).resolves.toBe('SKIPPED');
    expect(channel.deliver).toHaveBeenCalledTimes(1);
    expect(double.tables.admission_notice_delivery_attempts).toHaveLength(1);
  });

  it('sweeps only undelivered notice facts under the attempt ceiling, bounded to 100', async () => {
    const double = build({
      outbox: [
        outboxRow({
          id: 'exhausted',
          delivery_state: 'FAILED',
          attempts: MAX_ATTEMPTS,
        }),
        outboxRow({
          id: 'delivered',
          delivery_state: 'DELIVERED',
          attempts: 1,
          delivered_at: NOW,
        }),
        outboxRow({
          id: 'review-fact',
          event_type: 'ADMISSION_REVIEW_RECORDED',
          aggregate_type: 'AdmissionReview',
        }),
      ],
    });
    const channel = scripted('SANDBOX', []);
    const findMany = jest.spyOn(
      double.prisma.admission_outbox as { findMany: (a: unknown) => unknown },
      'findMany',
    );
    const summary = await relay(double, [channel]).sweep(NOW, 5000);
    expect(summary.examined).toBe(0);
    expect(channel.deliver).not.toHaveBeenCalled();
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 100 }),
    );
    expect(double.tables.admission_outbox.map((row) => row.attempts)).toEqual([
      MAX_ATTEMPTS,
      1,
      0,
    ]);
  });

  it('an offer notice names the current offer version and the school-local deadline in the school timezone', async () => {
    const offer = (id: string, version: number, state: string): Row => ({
      id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      application_id: APPLICATION,
      decision_id: DECISION,
      offer_version: version,
      offer_state: state,
      expires_at: new Date('2026-11-25T08:00:00Z'),
      local_deadline: new Date('2026-11-25T00:00:00Z'),
    });
    const double = build({
      decisions: [
        {
          id: DECISION,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          application_id: APPLICATION,
          outcome: 'ADMIT',
          decision_version: 1,
          notice_state: 'PENDING',
        },
      ],
      offers: [offer(OFFER_V1, 1, 'SUPERSEDED'), offer(OFFER_V2, 2, 'ISSUED')],
      outbox: [
        outboxRow({
          id: 'outbox-offer-v1',
          event_type: 'ADMISSION_OFFER_ISSUED',
          aggregate_type: 'AdmissionOffer',
          aggregate_id: OFFER_V1,
        }),
      ],
    });
    const channel = scripted('SANDBOX', [DELIVERED]);
    await relay(double, [channel]).sweep(NOW);

    const [[delivery]] = channel.deliver.mock.calls as [
      [AdmissionsNoticeDelivery],
    ];
    expect(delivery.notice).toMatchObject({
      kind: 'OFFER',
      decision_id: DECISION,
      decision_version: 1,
      offer_id: OFFER_V2,
      offer_version: 2,
      supersedes_earlier_version: true,
      deadline: {
        timezone: 'Africa/Lagos',
        local_date: '2026-11-25',
        respond_by_local: '2026-11-25 23:59',
        respond_by_utc: '2026-11-25T23:00:00.000Z',
      },
      appeal: { available: true, decision_id: DECISION, decision_version: 1 },
    });
    // The delivery names the subject by aggregate only: no contact or identity.
    expect(Object.keys(delivery).sort()).toEqual([
      'attempt_no',
      'delivery_key',
      'notice',
      'organization_id',
      'subject',
      'tenant_id',
    ]);
    expect(JSON.stringify(delivery)).not.toMatch(/email|phone|contact|name/i);
    // An offer fact never writes a decision's notice_state.
    expect(double.tables.admission_decisions[0].notice_state).toBe('PENDING');
    expect(double.tables.admission_outbox[0].delivery_state).toBe('DELIVERED');
  });

  it('a fact whose subject is outside its tenant and school is FAILED as SUBJECT_NOT_FOUND, not delivered', async () => {
    const double = build({
      decisions: [
        {
          id: DECISION,
          tenant_id: '10000000-0000-0000-0000-0000000f21ff',
          organization_id: SCHOOL,
          application_id: APPLICATION,
          outcome: 'ADMIT',
          decision_version: 1,
          notice_state: 'PENDING',
        },
      ],
    });
    const channel = scripted('SANDBOX', [DELIVERED]);
    expect((await relay(double, [channel]).sweep(NOW)).failed).toBe(1);
    expect(channel.deliver).not.toHaveBeenCalled();
    expect(double.tables.admission_notice_delivery_attempts[0]).toMatchObject({
      channel: 'NONE',
      outcome: 'FAILED',
      failure_code: 'SUBJECT_NOT_FOUND',
    });
    // The foreign tenant's decision is untouched.
    expect(double.tables.admission_decisions[0].notice_state).toBe('PENDING');
  });

  it('every relay write predicates the fact tenant and school', async () => {
    const double = build({});
    await relay(double, [scripted('SANDBOX', [DELIVERED])]).sweep(NOW);
    const outboxWrites = (
      double.prisma.admission_outbox as { updateMany: jest.Mock }
    ).updateMany.mock.calls;
    const decisionWrites = (
      double.prisma.admission_decisions as { updateMany: jest.Mock }
    ).updateMany.mock.calls;
    expect(outboxWrites.length).toBeGreaterThan(0);
    for (const [args] of [...outboxWrites, ...decisionWrites]) {
      expect(args.where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
    }
    // The decision write changes notice_state only.
    for (const [args] of decisionWrites) {
      expect(Object.keys(args.data)).toEqual(['notice_state']);
    }
  });

  it('a failure while recording the attempt rolls the attempt rows back and leaves the fact retryable', async () => {
    const double = build({});
    const decisions = double.prisma.admission_decisions as {
      updateMany: jest.Mock;
    };
    decisions.updateMany.mockRejectedValueOnce(new Error('db unavailable'));
    const service = relay(double, [
      scripted('SANDBOX', [DELIVERED, DELIVERED]),
    ]);

    await expect(service.sweep(NOW)).rejects.toThrow('db unavailable');
    expect(double.tables.admission_notice_delivery_attempts).toEqual([]);
    expect(double.tables.admission_outbox[0]).toMatchObject({
      delivery_state: 'PENDING',
      attempts: 1,
    });

    await expect(service.sweep(NOW)).resolves.toMatchObject({ delivered: 1 });
    expect(double.tables.admission_outbox[0]).toMatchObject({
      delivery_state: 'DELIVERED',
      attempts: 2,
    });
  });

  it('logs counts only, never identifiers or notice content (FR-020)', async () => {
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    const double = build({});
    await relay(double, [scripted('SANDBOX', [DELIVERED])]).sweep(NOW);
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).toContain('examined=1');
    for (const secret of [
      TENANT,
      SCHOOL,
      DECISION,
      APPLICATION,
      'outbox-decision',
      'criterion',
    ]) {
      expect(logged).not.toContain(secret);
    }
  });

  it('the cron route runs under CRON_SECRET and the release guard, which denies while the profile does not admit the row', () => {
    expect(
      Reflect.getMetadata(GUARDS_METADATA, AdmissionsOutboxRelayCronController),
    ).toEqual([CronSecretGuard, AdmissionsReleaseGuard]);
    const handler = AdmissionsOutboxRelayCronController.prototype.run;
    expect(Reflect.getMetadata(ADMISSIONS_ROW_KEY, handler)).toBe(
      'BP-ADMISSION-DECIDE-001',
    );
    expect(isAdmissionsRowAdmitted('BP-ADMISSION-DECIDE-001')).toBe(false);
  });
});
