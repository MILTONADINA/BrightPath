import { gatherGateFacts, isProviderAdmitted } from './job-gate.helper';

const job = (over: Record<string, unknown> = {}) =>
  ({
    id: 'j1',
    queue: 'email',
    tenant_id: 't1',
    organization_id: 'o1',
    actor_user_id: 'u1',
    ...over,
  }) as never;
const NOW = new Date('2026-11-18T00:00:00Z');

function prismaWith(
  over: {
    tenant?: unknown;
    school?: unknown;
    role?: unknown;
    sub?: unknown;
  } = {},
) {
  const pick = <T>(key: string, dflt: T) =>
    key in over ? (over as Record<string, unknown>)[key] : dflt;
  return {
    tenants: { findFirst: jest.fn(async () => pick('tenant', { id: 't1' })) },
    organizations: {
      findFirst: jest.fn(async () => pick('school', { id: 'o1' })),
    },
    user_roles: { findFirst: jest.fn(async () => pick('role', { id: 'r1' })) },
    tenant_trials: { findFirst: jest.fn(async () => null) },
    tenant_subscription: {
      findUnique: jest.fn(async () =>
        pick('sub', { status: 'active', current_period_end: null }),
      ),
    },
  };
}
const facts = (p: ReturnType<typeof prismaWith>, j = job()) =>
  gatherGateFacts(p as never, j, NOW);

describe('isProviderAdmitted', () => {
  it('a job with no provider is always admitted, and a provider needs the restricted allow-list there', () => {
    expect(isProviderAdmitted(null, { NODE_ENV: 'production' })).toBe(true);
    expect(isProviderAdmitted('email', { NODE_ENV: 'production' })).toBe(true);
    expect(isProviderAdmitted('sms' as never, { NODE_ENV: 'production' })).toBe(
      false,
    );
    expect(isProviderAdmitted('sms' as never, { NODE_ENV: 'test' })).toBe(true);
  });
});

describe('gatherGateFacts authority', () => {
  it('a global job (no tenant) is current only with no school and no actor, and needs no entitlement', async () => {
    const p = prismaWith();
    expect(
      await facts(
        p,
        job({ tenant_id: null, organization_id: null, actor_user_id: null }),
      ),
    ).toMatchObject({ authorityCurrent: true, entitlementOpen: true });
    expect(
      (
        await facts(
          p,
          job({ tenant_id: null, organization_id: 'o1', actor_user_id: null }),
        )
      ).authorityCurrent,
    ).toBe(false);
    expect(
      (
        await facts(
          p,
          job({ tenant_id: null, organization_id: null, actor_user_id: 'u1' }),
        )
      ).authorityCurrent,
    ).toBe(false);
    expect(p.tenants.findFirst).not.toHaveBeenCalled();
  });

  it('is not current when the tenant, the school in that tenant, or the actor role is gone', async () => {
    expect((await facts(prismaWith({ tenant: null }))).authorityCurrent).toBe(
      false,
    );
    const noSchool = prismaWith({ school: null });
    expect((await facts(noSchool)).authorityCurrent).toBe(false);
    expect(noSchool.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: 'o1', tenant_id: 't1' },
      select: { id: true },
    });
    const noRole = prismaWith({ role: null });
    expect((await facts(noRole)).authorityCurrent).toBe(false);
    expect(noRole.user_roles.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: 'u1',
        tenant_id: 't1',
        OR: [{ organization_id: null }, { organization_id: 'o1' }],
      },
      select: { id: true },
    });
  });

  it('is current for a tenant-level job whose actor holds a role, with a tenant-only role predicate', async () => {
    const p = prismaWith();
    expect(
      (await facts(p, job({ organization_id: null }))).authorityCurrent,
    ).toBe(true);
    expect(p.organizations.findFirst).not.toHaveBeenCalled();
    expect(p.user_roles.findFirst).toHaveBeenCalledWith({
      where: { user_id: 'u1', tenant_id: 't1' },
      select: { id: true },
    });
  });
});

describe('gatherGateFacts entitlement', () => {
  it('is closed without a subscription or with a lapsed status', async () => {
    expect((await facts(prismaWith({ sub: null }))).entitlementOpen).toBe(
      false,
    );
    expect(
      (
        await facts(
          prismaWith({ sub: { status: 'canceled', current_period_end: null } }),
        )
      ).entitlementOpen,
    ).toBe(false);
    expect(
      (
        await facts(
          prismaWith({ sub: { status: 'past_due', current_period_end: null } }),
        )
      ).entitlementOpen,
    ).toBe(false);
  });

  it('keeps a past-due tenant open for 14 days of grace and closes after', async () => {
    const within = new Date(NOW.getTime() - 13 * 86_400_000);
    const beyond = new Date(NOW.getTime() - 15 * 86_400_000);
    expect(
      (
        await facts(
          prismaWith({
            sub: { status: 'past_due', current_period_end: within },
          }),
        )
      ).entitlementOpen,
    ).toBe(true);
    expect(
      (
        await facts(
          prismaWith({
            sub: { status: 'past_due', current_period_end: beyond },
          }),
        )
      ).entitlementOpen,
    ).toBe(false);
    expect(
      (
        await facts(
          prismaWith({ sub: { status: 'trialing', current_period_end: null } }),
        )
      ).entitlementOpen,
    ).toBe(true);
  });

  it('a queue with no operation policy is neither profile- nor provider-admitted', async () => {
    expect(
      await facts(prismaWith(), job({ queue: 'unknown-queue' })),
    ).toMatchObject({ profileAdmitted: false, providerAdmitted: false });
  });
});
