import { PrismaService } from '../../prisma/prisma.service';
import {
  authorizeSmsDispatch,
  createSmsDispatchContext,
  reserveSmsDispatch,
} from './sms-dispatch-governance.helper';

const tenantId = '11111111-1111-4111-8111-111111111111';
const context = {
  reservationKey: 'notification:n-1',
  channel: 'sms' as const,
  audience: 'send' as const,
  actorId: 'system:notifications',
  actorKind: 'system_notification' as const,
  permissionVerified: true,
  throttleClaimed: true,
};

function prismaWith(row: unknown) {
  const queryRaw = jest.fn().mockResolvedValue([row]);
  const prisma = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    // FR-017: the tenant has an approved segment budget that admits one send.
    comm_outbox: {
      aggregate: jest
        .fn()
        .mockResolvedValue({ _sum: { reserved_segments: 0 } }),
    },
    communication_provider_acceptances: {
      aggregate: jest.fn().mockResolvedValue({ _sum: { segments: 0 } }),
    },
    communication_sms_budget_policies: {
      findFirst: jest.fn().mockResolvedValue({
        version: 1,
        max_bytes_per_message: 1120,
        max_segments_per_message: 10,
        period_segment_allowance: 1000,
        period_start: new Date('2000-01-01T00:00:00.000Z'),
        period_end: new Date('2100-01-01T00:00:00.000Z'),
      }),
    },
    $queryRaw: queryRaw,
  } as unknown as PrismaService;
  return { prisma, queryRaw };
}

describe('reserveSmsDispatch', () => {
  it('rejects an empty or non-positive recipient count before touching the database', async () => {
    const { prisma, queryRaw } = prismaWith({
      entitled: true,
      limit_value: null,
      reserved: true,
    });

    await expect(
      reserveSmsDispatch(prisma, tenantId, 0, context),
    ).resolves.toMatchObject({
      allowed: false,
      reason: 'SMS_QUOTA_EXCEEDED',
    });
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('returns the authoritative entitlement and reservation verdict', async () => {
    const { prisma } = prismaWith({
      entitled: true,
      limit_value: 20,
      reserved: true,
    });

    await expect(
      reserveSmsDispatch(prisma, tenantId, 1, context),
    ).resolves.toEqual({
      allowed: true,
      entitled: true,
      reserved: true,
      limit: 20,
    });
  });

  it('fails closed when the paid feature is absent', async () => {
    const { prisma, queryRaw } = prismaWith({
      entitled: false,
      limit_value: null,
      reserved: false,
    });

    await expect(
      reserveSmsDispatch(prisma, tenantId, 1, context),
    ).resolves.toMatchObject({
      allowed: false,
      reason: 'SMS_NOT_ENTITLED',
    });
    const statement = queryRaw.mock.calls[0][0] as {
      strings: readonly string[];
      values: unknown[];
    };
    const sql = statement.strings.join('');
    expect(sql).toContain('JOIN public.plan_catalog');
    expect(sql).toContain('INSERT INTO public.usage_counters');
    expect(sql).toContain('ON CONFLICT (tenant_id, counter_key, period_start)');
    expect(statement.values).toContain('sms_notifications');
    expect(statement.values).toContain('sms_sent');
    expect(statement.values).toContain(1);
  });

  it('fails closed when the atomic reservation hits the plan limit', async () => {
    const { prisma } = prismaWith({
      entitled: true,
      limit_value: 1,
      reserved: false,
    });

    await expect(
      reserveSmsDispatch(prisma, tenantId, 2, {
        ...context,
        audience: 'broadcast',
      }),
    ).resolves.toMatchObject({
      allowed: false,
      reason: 'SMS_QUOTA_EXCEEDED',
      limit: 1,
    });
  });

  it('rejects an unverified permission context before any database write', async () => {
    const { prisma, queryRaw } = prismaWith({
      entitled: true,
      limit_value: 20,
      reserved: true,
    });

    await expect(
      reserveSmsDispatch(prisma, tenantId, 1, {
        ...context,
        permissionVerified: false,
      }),
    ).resolves.toMatchObject({
      allowed: false,
      reason: 'SMS_POLICY_NOT_VERIFIED',
    });
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('rejects a multi-recipient send that is not classified as broadcast', async () => {
    const { prisma, queryRaw } = prismaWith({
      entitled: true,
      limit_value: 20,
      reserved: true,
    });

    await expect(
      reserveSmsDispatch(prisma, tenantId, 2, context),
    ).resolves.toMatchObject({
      allowed: false,
      reason: 'SMS_AUDIENCE_MISMATCH',
    });
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('claims the canonical daily slot for an internal notification alias', async () => {
    const { prisma, queryRaw } = prismaWith({
      entitled: true,
      limit_value: null,
      reserved: true,
    });
    queryRaw.mockResolvedValueOnce([{ count: 1 }]);

    await expect(
      reserveSmsDispatch(prisma, tenantId, 1, {
        ...context,
        throttleClaimed: false,
      }),
    ).resolves.toMatchObject({ allowed: true });
    expect(queryRaw).toHaveBeenCalledTimes(2);
    expect(
      (queryRaw.mock.calls[0][0] as { strings: string[] }).strings.join(''),
    ).toContain('INSERT INTO public.rate_limit');
  });

  it('charges the canonical daily throttle by exact recipient count', async () => {
    const { prisma, queryRaw } = prismaWith({
      entitled: true,
      limit_value: null,
      reserved: true,
    });
    queryRaw.mockResolvedValueOnce([{ count: 3 }]);

    await expect(
      reserveSmsDispatch(prisma, tenantId, 3, {
        ...context,
        audience: 'broadcast',
        throttleClaimed: false,
      }),
    ).resolves.toMatchObject({ allowed: true });
    const daily = queryRaw.mock.calls[0][0] as { values: unknown[] };
    expect(daily.values.filter((value) => value === 3)).toHaveLength(3);
    expect(daily.values).not.toContain(4);
  });

  it('fails closed when the canonical throttle is exhausted or unavailable', async () => {
    const exhausted = prismaWith([]);
    exhausted.queryRaw.mockResolvedValueOnce([]);
    await expect(
      reserveSmsDispatch(exhausted.prisma, tenantId, 1, {
        ...context,
        throttleClaimed: false,
      }),
    ).resolves.toMatchObject({
      allowed: false,
      reason: 'SMS_THROTTLED',
    });

    const unavailable = prismaWith({ count: 1 });
    unavailable.queryRaw.mockRejectedValueOnce(new Error('rate-limit-down'));
    await expect(
      reserveSmsDispatch(unavailable.prisma, tenantId, 1, {
        ...context,
        throttleClaimed: false,
      }),
    ).resolves.toMatchObject({
      allowed: false,
      reason: 'SMS_GOVERNANCE_UNAVAILABLE',
    });
  });
});

describe('authorizeSmsDispatch', () => {
  it('requires a context for a production provider call', async () => {
    const { prisma, queryRaw } = prismaWith({
      entitled: true,
      limit_value: null,
      reserved: true,
    });

    await expect(
      authorizeSmsDispatch(prisma, tenantId, 1, undefined, true),
    ).resolves.toEqual({
      governed: false,
      error: 'SMS_GOVERNANCE_CONTEXT_REQUIRED',
    });
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('leaves development simulation ungoverned when no tenant context exists', async () => {
    const { prisma } = prismaWith({});
    await expect(
      authorizeSmsDispatch(prisma, undefined, 1, undefined, false),
    ).resolves.toEqual({ governed: false });
  });

  it('returns the shared reservation denial to the provider boundary', async () => {
    const { prisma } = prismaWith({
      entitled: false,
      limit_value: null,
      reserved: false,
    });

    await expect(
      authorizeSmsDispatch(prisma, tenantId, 1, context, false),
    ).resolves.toEqual({
      governed: true,
      error: 'SMS_NOT_ENTITLED',
    });
  });

  it('creates a fully classified route context', () => {
    expect(
      createSmsDispatchContext({
        actorId: 'user-1',
        actorKind: 'route',
        audience: 'broadcast',
      }),
    ).toMatchObject({
      channel: 'sms',
      audience: 'broadcast',
      actorId: 'user-1',
      permissionVerified: true,
      throttleClaimed: true,
    });
  });
});
