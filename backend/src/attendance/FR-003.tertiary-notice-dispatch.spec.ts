import * as deliveryHelper from './tertiary-notice-delivery.helper';
import { TertiaryNoticeDispatchService } from './tertiary-notice-dispatch.service';
import type { NoticeDispatchAdapter } from './tertiary-notice-dispatch.adapter';
import {
  approvedRule,
  asPrisma,
  prismaMock,
  RULE,
  SCHOOL,
  TENANT,
  type PrismaMock,
} from './tertiary-attendance-fixture.spec-helper';

const SCOPE = { tenantId: TENANT, organizationId: SCHOOL };
const NOTICE_ID = 'notice-1';
const NOTICE_RULE = {
  audiences: ['LEARNER', 'GUARDIAN'],
  channels: ['IN_APP', 'SMS'],
  authenticated_channels: ['IN_APP'],
  wording_keys: ['attendance.advisory'],
  locales: ['en'],
};

const notice = (state: string) => ({
  id: NOTICE_ID,
  state,
  policy_rule_id: RULE,
  wording_key: 'attendance.advisory',
  locale: 'en',
  carries_sensitive_percentage: false,
});

type Delivery = {
  id: string;
  audience: string;
  channel: string;
  recipient_ref: string | null;
};

/** Claim query selects notice_id; revalidation query selects audience. */
function queue(prisma: PrismaMock, deliveries: Delivery[]): void {
  prisma.attendance_notice_deliveries.findMany.mockImplementation(
    (args: { select: Record<string, boolean> }) =>
      Promise.resolve(
        args.select.notice_id
          ? deliveries.map((d) => ({ id: d.id, notice_id: NOTICE_ID }))
          : deliveries,
      ),
  );
}

function deniedWith(prisma: PrismaMock, code: string) {
  return prisma.attendance_notice_deliveries.updateMany.mock.calls.filter(
    ([args]: [{ data: { state: string; denial_code: string | null } }]) =>
      args.data.state === 'DENIED' && args.data.denial_code === code,
  );
}

function expectNoAcademicWrite(prisma: PrismaMock): void {
  for (const model of [
    'attendance_eligibility_decisions',
    'attendance_decision_appeals',
    'attendance_decision_appeal_outcomes',
    'academic_exceptions',
  ] as const) {
    expect(prisma[model].create).not.toHaveBeenCalled();
    expect(prisma[model].createMany).not.toHaveBeenCalled();
    expect(prisma[model].updateMany).not.toHaveBeenCalled();
  }
}

describe('FR-003 / US-86.2 queued advisory notices are revalidated before dispatch', () => {
  let prisma: PrismaMock;
  let sandbox: NoticeDispatchAdapter & { send: jest.Mock };

  const service = (adapters: NoticeDispatchAdapter[] = []) =>
    new TertiaryNoticeDispatchService(asPrisma(prisma), adapters);

  beforeEach(() => {
    prisma = prismaMock();
    sandbox = {
      channel: 'IN_APP',
      send: jest.fn().mockResolvedValue({ accepted: true }),
    };
    approvedRule(prisma, { NOTICE: NOTICE_RULE });
  });

  afterEach(() => jest.restoreAllMocks());

  it('FR-003 US-86.2 a queued warning whose guardian relationship was revoked denies and never reaches an adapter', async () => {
    prisma.attendance_notices.findMany.mockResolvedValue([notice('ISSUED')]);
    queue(prisma, [
      {
        id: 'd-1',
        audience: 'GUARDIAN',
        channel: 'IN_APP',
        recipient_ref: 'g-1',
      },
    ]);

    const result = await service([sandbox]).dispatchScope(SCOPE);

    expect(sandbox.send).not.toHaveBeenCalled();
    expect(deniedWith(prisma, 'guardian_relationship_absent')).toHaveLength(1);
    expect(result.delivered).toBe(0);
    expectNoAcademicWrite(prisma);
  });

  it('FR-003 US-86.2 a notice policy removed after queuing denies dispatch with policy_missing', async () => {
    prisma.attendance_notices.findMany.mockResolvedValue([notice('ISSUED')]);
    prisma.tertiary_attendance_policy_rules.findFirst.mockResolvedValue(null);
    queue(prisma, [
      {
        id: 'd-1',
        audience: 'LEARNER',
        channel: 'IN_APP',
        recipient_ref: null,
      },
    ]);

    await service([sandbox]).dispatchScope(SCOPE);

    expect(sandbox.send).not.toHaveBeenCalled();
    expect(deniedWith(prisma, 'policy_missing')).toHaveLength(1);
    expect(
      prisma.tertiary_attendance_policy_rules.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: RULE,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          status: 'APPROVED',
        }),
      }),
    );
    expectNoAcademicWrite(prisma);
  });

  it('FR-003 US-86.2 an admitted delivery with no adapter for its channel is DENIED with channel_adapter_missing', async () => {
    prisma.attendance_notices.findMany.mockResolvedValue([notice('ISSUED')]);
    queue(prisma, [
      { id: 'd-1', audience: 'LEARNER', channel: 'SMS', recipient_ref: null },
    ]);
    jest
      .spyOn(deliveryHelper, 'revalidatePendingDeliveriesDetailed')
      .mockResolvedValue({
        denied: 0,
        admitted: [
          {
            id: 'd-1',
            audience: 'LEARNER',
            channel: 'SMS',
            recipient_ref: null,
          },
        ],
      });

    const result = await service([sandbox]).dispatchScope(SCOPE);

    expect(sandbox.send).not.toHaveBeenCalled();
    expect(deniedWith(prisma, 'channel_adapter_missing')).toHaveLength(1);
    expect(result.denials).toEqual({ channel_adapter_missing: 1 });
    expect(
      prisma.attendance_notice_deliveries.updateMany,
    ).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ state: 'DELIVERED' }),
      }),
    );
  });

  it('FR-003 US-86.2 the default module registry (no adapters) never sends', async () => {
    prisma.attendance_notices.findMany.mockResolvedValue([notice('ISSUED')]);
    queue(prisma, [
      {
        id: 'd-1',
        audience: 'LEARNER',
        channel: 'IN_APP',
        recipient_ref: null,
      },
    ]);
    jest
      .spyOn(deliveryHelper, 'revalidatePendingDeliveriesDetailed')
      .mockResolvedValue({
        denied: 0,
        admitted: [
          {
            id: 'd-1',
            audience: 'LEARNER',
            channel: 'IN_APP',
            recipient_ref: null,
          },
        ],
      });

    const result = await service([]).dispatchScope(SCOPE);

    expect(result.delivered).toBe(0);
    expect(deniedWith(prisma, 'channel_adapter_missing')).toHaveLength(1);
  });

  it('FR-003 US-86.2 only minimum content reaches a sandbox adapter for an admitted delivery', async () => {
    prisma.attendance_notices.findMany.mockResolvedValue([notice('ISSUED')]);
    queue(prisma, [
      {
        id: 'd-1',
        audience: 'LEARNER',
        channel: 'IN_APP',
        recipient_ref: 'r-1',
      },
    ]);
    jest
      .spyOn(deliveryHelper, 'revalidatePendingDeliveriesDetailed')
      .mockResolvedValue({
        denied: 0,
        admitted: [
          {
            id: 'd-1',
            audience: 'LEARNER',
            channel: 'IN_APP',
            recipient_ref: 'r-1',
          },
        ],
      });

    const result = await service([sandbox]).dispatchScope(SCOPE);

    expect(sandbox.send).toHaveBeenCalledWith({
      deliveryId: 'd-1',
      tenantId: TENANT,
      organizationId: SCHOOL,
      noticeId: NOTICE_ID,
      audience: 'LEARNER',
      channel: 'IN_APP',
      recipientRef: 'r-1',
      wordingKey: 'attendance.advisory',
      locale: 'en',
    });
    expect(result.delivered).toBe(1);
  });

  it('FR-003 US-86.2 a withdrawn notice has its PENDING deliveries denied, not sent', async () => {
    prisma.attendance_notices.findMany.mockResolvedValue([notice('WITHDRAWN')]);
    queue(prisma, [
      {
        id: 'd-1',
        audience: 'LEARNER',
        channel: 'IN_APP',
        recipient_ref: null,
      },
    ]);
    const revalidate = jest.spyOn(
      deliveryHelper,
      'revalidatePendingDeliveriesDetailed',
    );

    await service([sandbox]).dispatchScope(SCOPE);

    expect(sandbox.send).not.toHaveBeenCalled();
    expect(revalidate).not.toHaveBeenCalled();
    expect(prisma.attendance_notice_deliveries.updateMany).toHaveBeenCalledWith(
      {
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          notice_id: NOTICE_ID,
          state: 'PENDING',
          // INV-AUTHZ-156: a withdrawn notice cannot expand the claimed batch.
          id: { in: ['d-1'] },
        },
        data: expect.objectContaining({
          state: 'DENIED',
          denial_code: 'notice_withdrawn',
        }),
      },
    );
  });

  it('FR-003 US-86.2 every query is tenant- and leaf-scoped, bounded, and the batch writes one audit row and no eligibility row', async () => {
    prisma.attendance_notices.findMany.mockResolvedValue([notice('ISSUED')]);
    queue(prisma, [
      { id: 'd-1', audience: 'GUARDIAN', channel: 'SMS', recipient_ref: null },
    ]);

    await service([sandbox]).dispatchScope(SCOPE);

    for (const [args] of [
      ...prisma.attendance_notice_deliveries.findMany.mock.calls,
      ...prisma.attendance_notices.findMany.mock.calls,
      ...prisma.attendance_notice_deliveries.updateMany.mock.calls,
    ] as [{ where: Record<string, unknown>; take?: number }][]) {
      expect(args.where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
      if (args.take !== undefined) expect(args.take).toBeLessThanOrEqual(100);
    }
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(prisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          school_id: SCHOOL,
          action: 'tertiary.notice.dispatch',
        }),
      }),
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expectNoAcademicWrite(prisma);
  });

  it('FR-003 an empty claim writes nothing', async () => {
    const result = await service([sandbox]).dispatchScope(SCOPE);
    expect(result.claimed).toBe(0);
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it.each(['ISSUED', 'WITHDRAWN'])(
    'INV-AUTHZ-156 a %s notice cannot expand a 100-delivery claim into its unclaimed recipients',
    async (state) => {
      const row = (noticeIndex: number, item: number) => ({
        id: `delivery-${noticeIndex}-${item}`,
        notice_id: `notice-${noticeIndex}`,
        audience: 'GUARDIAN',
        channel: 'IN_APP',
        recipient_ref: null,
        state: 'PENDING',
      });
      const pending = [
        ...Array.from({ length: 100 }, (_, index) => row(index, 0)),
        ...Array.from({ length: 100 }, (_, index) =>
          Array.from({ length: 100 }, (_, item) => row(index, item + 1)),
        ).flat(),
      ];
      prisma.attendance_notices.findMany.mockResolvedValue(
        Array.from({ length: 100 }, (_, index) => ({
          ...notice(state),
          id: `notice-${index}`,
        })),
      );
      prisma.attendance_notice_deliveries.findMany.mockImplementation(
        (args: {
          where: { notice_id?: string; id?: { in: string[] } };
          take: number;
        }) =>
          Promise.resolve(
            pending
              .filter(
                (delivery) =>
                  delivery.state === 'PENDING' &&
                  (!args.where.notice_id ||
                    delivery.notice_id === args.where.notice_id) &&
                  (!args.where.id || args.where.id.in.includes(delivery.id)),
              )
              .slice(0, args.take),
          ),
      );
      const changed: string[] = [];
      prisma.attendance_notice_deliveries.updateMany.mockImplementation(
        (args: {
          where: { notice_id?: string; id?: string | { in: string[] } };
          data: { state: string };
        }) => {
          const selected = pending.filter(
            (delivery) =>
              delivery.state === 'PENDING' &&
              (!args.where.notice_id ||
                delivery.notice_id === args.where.notice_id) &&
              (typeof args.where.id === 'string'
                ? delivery.id === args.where.id
                : !args.where.id || args.where.id.in.includes(delivery.id)),
          );
          for (const delivery of selected) {
            delivery.state = args.data.state;
            changed.push(delivery.id);
          }
          return Promise.resolve({ count: selected.length });
        },
      );
      const first = await service([]).dispatchScope(SCOPE);
      expect(first.claimed).toBe(100);
      expect(first.denied).toBe(100);
      expect(changed).toHaveLength(100);
      const next = await service([]).dispatchScope(SCOPE);
      expect(next.claimed).toBe(100);
      expect(next.denied).toBe(100);
      expect(changed).toHaveLength(200);
      expect(new Set(changed).size).toBe(200);
      expect(sandbox.send).not.toHaveBeenCalled();
    },
  );

  it('sums a bounded batch for every school that still has pending deliveries', async () => {
    prisma.attendance_notice_deliveries.findMany.mockResolvedValueOnce([
      { tenant_id: TENANT, organization_id: SCHOOL },
    ]);
    const totals = await service([sandbox]).dispatchDue(
      new Date('2026-11-10T00:00:00Z'),
    );
    expect(totals).toEqual({ scopes: 1, claimed: 0, delivered: 0, denied: 0 });
    expect(prisma.attendance_notice_deliveries.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { state: 'PENDING' },
        distinct: ['tenant_id', 'organization_id'],
        take: 20,
      }),
    );
  });
});
