import { UnauthorizedException } from '@nestjs/common';
import {
  resolveEffectiveImpersonation,
  shouldApplyImpersonation,
} from './impersonation-context.helper';

const SESSION = '123e4567-e89b-42d3-a456-426614174000';

describe('effective impersonation context', () => {
  const prisma = {
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
  };

  beforeEach(() => jest.clearAllMocks());

  it('binds an active opaque session to its original actor and target tenant', async () => {
    prisma.$queryRaw.mockImplementation(async (strings: unknown) =>
      (strings as string[]).join('?').includes('FROM user_roles')
        ? // INV-SEC-059: the actor still holds a covering admin row.
          [{ role: 'admin', tenant_id: 'tenant-1', organization_id: null }]
        : [
            {
              target_user_id: 'target-1',
              tenant_id: 'tenant-1',
              email: 'target@example.test',
              status: 'active',
              target_organization_id: 'school-a',
              // Feature 82 FR-011: an active elevation always carries an expiry.
              expires_at: new Date(Date.now() + 30 * 60_000),
            },
          ],
    );
    prisma.$executeRaw.mockResolvedValue(1);

    await expect(
      resolveEffectiveImpersonation(
        prisma as never,
        'actor-1',
        `impersonation_${SESSION}`,
        {
          method: 'GET',
          originalUrl: '/api/v1/students',
        } as never,
      ),
    ).resolves.toEqual({
      actorUserId: 'actor-1',
      effectiveUserId: 'target-1',
      tenantId: 'tenant-1',
      sessionId: SESSION,
      email: 'target@example.test',
    });
    const sql = (prisma.$queryRaw.mock.calls[0][0] as string[]).join('?');
    expect(sql).toContain('il.admin_id');
    expect(sql).toContain('target.tenant_id = il.tenant_id');
    expect(prisma.$queryRaw.mock.calls[0]).toContain('actor-1');
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it('rejects malformed or inactive credentials without an effective identity', async () => {
    await expect(
      resolveEffectiveImpersonation(
        prisma as never,
        'actor-1',
        'impersonation_client-selected',
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();

    prisma.$queryRaw.mockResolvedValue([]);
    await expect(
      resolveEffectiveImpersonation(
        prisma as never,
        'actor-1',
        `impersonation_${SESSION}`,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('rejects a disabled target even while the log row is active', async () => {
    prisma.$queryRaw.mockResolvedValue([
      {
        target_user_id: 'target-1',
        tenant_id: 'tenant-1',
        email: null,
        status: 'archived',
      },
    ]);
    await expect(
      resolveEffectiveImpersonation(
        prisma as never,
        'actor-1',
        `impersonation_${SESSION}`,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('keeps lifecycle/audit routes on the original support identity', () => {
    expect(
      shouldApplyImpersonation({
        originalUrl: `/api/v1/auth/impersonation/${SESSION}/end`,
      } as never),
    ).toBe(false);
    expect(
      shouldApplyImpersonation({ originalUrl: '/api/v1/students' } as never),
    ).toBe(true);
  });
});

describe('US-82.5 effective impersonation honours the support-elevation contract', () => {
  const prisma = { $queryRaw: jest.fn(), $executeRaw: jest.fn() };
  beforeEach(() => jest.clearAllMocks());

  it.each([
    ['an expired elevation', new Date(Date.now() - 1_000)],
    ['a NULL expiry (never non-expiring)', null],
  ])(
    'FR-011 refuses %s with 403 SUPPORT_ELEVATION_EXPIRED and audits nothing',
    async (_label, expiresAt) => {
      prisma.$queryRaw.mockResolvedValue([
        {
          target_user_id: 'target-1',
          tenant_id: 'tenant-1',
          email: null,
          status: 'active',
          target_organization_id: 'school-a',
          started_at: new Date(Date.now() - 61 * 60_000),
          expires_at: expiresAt,
        },
      ]);
      await expect(
        resolveEffectiveImpersonation(
          prisma as never,
          'actor-1',
          `impersonation_${SESSION}`,
        ),
      ).rejects.toMatchObject({
        status: 403,
        response: { code: 'AUTH.SUPPORT_ELEVATION.EXPIRED' },
      });
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
      const sql = (prisma.$queryRaw.mock.calls[0][0] as string[]).join('?');
      expect(sql).not.toContain('expires_at IS NULL OR');
    },
  );
});

describe('auth-4 an impersonation session never outlives the admin role or an unlocked target', () => {
  const prisma = { $queryRaw: jest.fn(), $executeRaw: jest.fn() };
  beforeEach(() => jest.clearAllMocks());

  const activeSession = (status: string) => ({
    target_user_id: 'target-1',
    tenant_id: 'tenant-1',
    email: null,
    status,
    target_organization_id: 'school-a',
    expires_at: new Date(Date.now() + 30 * 60_000),
  });
  const withGrants = (grants: unknown[], status = 'active') =>
    prisma.$queryRaw.mockImplementation(async (strings: unknown) =>
      (strings as string[]).join('?').includes('FROM user_roles')
        ? grants
        : [activeSession(status)],
    );
  const resolve = () =>
    resolveEffectiveImpersonation(
      prisma as never,
      'actor-1',
      `impersonation_${SESSION}`,
    );

  it.each<[string, unknown[]]>([
    ['holds no role row any more', []],
    [
      'was demoted to teacher',
      [{ role: 'teacher', tenant_id: 'tenant-1', organization_id: null }],
    ],
    [
      'was reassigned to another school',
      [{ role: 'admin', tenant_id: 'tenant-1', organization_id: 'school-b' }],
    ],
  ])(
    'INV-SEC-059 refuses an effective request once the actor %s, and audits nothing',
    async (_label, grants) => {
      withGrants(grants);
      await expect(resolve()).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
      const roleQueries = prisma.$queryRaw.mock.calls.filter((call) =>
        (call[0] as string[]).join('?').includes('FROM user_roles'),
      );
      expect(roleQueries).toHaveLength(1);
      expect(roleQueries[0]).toContain('actor-1');
    },
  );

  it('INV-SEC-012 refuses an effective request whose target is locked, even with a covering admin row', async () => {
    withGrants(
      [{ role: 'admin', tenant_id: 'tenant-1', organization_id: null }],
      'locked',
    );
    await expect(resolve()).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });
});
