import { ImportRateLimitService } from './import-rate-limit.service';

type PrismaMock = {
  profiles: { findUnique: jest.Mock };
  tenants: { findUnique: jest.Mock };
  user_invitations_v2: { count: jest.Mock };
};

const DEFAULT_CONFIG = {
  maxInvitesPerHour: 100,
  maxInvitesPerDay: 1000,
  maxBulkInviteSize: 500,
};

describe('ImportRateLimitService', () => {
  let service: ImportRateLimitService;
  let prisma: PrismaMock;

  beforeEach(() => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      tenants: { findUnique: jest.fn() },
      user_invitations_v2: { count: jest.fn() },
    };
    service = new ImportRateLimitService(prisma as never);
  });

  const withTenant = (t: string | null) =>
    prisma.profiles.findUnique.mockResolvedValue(t ? { tenant_id: t } : null);
  const withTier = (tier: string | null) =>
    prisma.tenants.findUnique.mockResolvedValue({ subscription_tier: tier });

  describe('getConfig', () => {
    it('returns default when no tenant', async () => {
      withTenant(null);
      expect(await service.getConfig('u1')).toEqual(DEFAULT_CONFIG);
    });

    it('returns premium tier config', async () => {
      withTenant('t1');
      withTier('Premium');
      expect(await service.getConfig('u1')).toEqual({
        maxInvitesPerHour: 500,
        maxInvitesPerDay: 5000,
        maxBulkInviteSize: 2000,
      });
    });

    it('returns default for unknown tier', async () => {
      withTenant('t1');
      withTier('mystery');
      expect(await service.getConfig('u1')).toEqual(DEFAULT_CONFIG);
    });

    it('returns default when tier is null', async () => {
      withTenant('t1');
      withTier(null);
      expect(await service.getConfig('u1')).toEqual(DEFAULT_CONFIG);
    });

    it('returns default when the tenant row is missing', async () => {
      withTenant('t1');
      prisma.tenants.findUnique.mockResolvedValue(null);
      expect(await service.getConfig('u1')).toEqual(DEFAULT_CONFIG);
    });
  });

  describe('check', () => {
    it('denies when bulk size exceeds limit', async () => {
      withTenant('t1');
      withTier('trial');
      const res = await service.check('u1', { requestedCount: 300 });
      expect(res.allowed).toBe(false);
      expect(res.reason).toContain('Bulk invite size');
      expect(prisma.user_invitations_v2.count).not.toHaveBeenCalled();
    });

    it('allows with full remaining when no tenant', async () => {
      withTenant(null);
      const res = await service.check('u1', { requestedCount: 10 });
      expect(res).toMatchObject({ allowed: true, remaining: 100 });
      expect(typeof res.resetAt).toBe('string');
    });

    it('denies when hourly limit reached', async () => {
      withTenant('t1');
      withTier('standard');
      prisma.user_invitations_v2.count
        .mockResolvedValueOnce(98) // hour
        .mockResolvedValueOnce(98); // day
      const res = await service.check('u1', { requestedCount: 10 });
      expect(res.allowed).toBe(false);
      expect(res.remaining).toBe(2);
      expect(res.reason).toContain('Hourly');
    });

    it('denies when daily limit reached', async () => {
      withTenant('t1');
      withTier('standard');
      prisma.user_invitations_v2.count
        .mockResolvedValueOnce(0) // hour
        .mockResolvedValueOnce(999); // day
      const res = await service.check('u1', { requestedCount: 5 });
      expect(res.allowed).toBe(false);
      expect(res.reason).toContain('Daily');
    });

    it('allows when within all limits', async () => {
      withTenant('t1');
      withTier('standard');
      prisma.user_invitations_v2.count
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(20);
      const res = await service.check('u1', { requestedCount: 10 });
      expect(res).toMatchObject({ allowed: true, remaining: 95 });
      expect(prisma.user_invitations_v2.count).toHaveBeenCalledWith({
        where: { tenant_id: 't1', created_at: { gte: expect.any(Date) } },
      });
    });

    it('clamps a client config override to the tier ceiling', async () => {
      withTenant('t1');
      withTier('trial'); // hour 50, day 500, bulk 200
      prisma.user_invitations_v2.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);
      const res = await service.check('u1', {
        requestedCount: 250,
        config: {
          maxInvitesPerHour: 9999,
          maxInvitesPerDay: 9999,
          maxBulkInviteSize: 9999,
        },
      });
      // 250 > trial bulk cap 200 => denied despite generous override
      expect(res.allowed).toBe(false);
      expect(res.reason).toContain('200');
    });
  });
});
