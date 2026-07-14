import { SecurityLoginAttemptsService } from './security-login-attempts.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SecurityLoginAttemptsService', () => {
  let service: SecurityLoginAttemptsService;
  const findUnique = jest.fn();
  const findMany = jest.fn();
  const count = jest.fn();
  const prisma = {
    profiles: { findUnique },
    login_attempts: { findMany, count },
  } as unknown as PrismaService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SecurityLoginAttemptsService(prisma);
  });

  const withTenant = () => findUnique.mockResolvedValue({ tenant_id: 't-1' });
  const noTenant = () => findUnique.mockResolvedValue(null);

  describe('listForUser', () => {
    it('returns [] when the caller has no tenant', async () => {
      noTenant();
      expect(await service.listForUser('c-1', 'u-2', 20)).toEqual([]);
      expect(findMany).not.toHaveBeenCalled();
    });

    it('returns [] when the caller id is empty', async () => {
      expect(await service.listForUser('', 'u-2', 20)).toEqual([]);
      expect(findUnique).not.toHaveBeenCalled();
    });

    it('scopes by target user_id AND the caller tenant, capped at 100', async () => {
      withTenant();
      const rows = [{ id: 'la-1' }];
      findMany.mockResolvedValue(rows);
      const result = await service.listForUser('c-1', 'u-2', 500);
      expect(result).toBe(rows);
      const arg = findMany.mock.calls[0][0];
      expect(arg.where).toEqual({ user_id: 'u-2', tenant_id: 't-1' });
      expect(arg.take).toBe(100);
      expect(arg.orderBy).toEqual({ created_at: 'desc' });
    });
  });

  describe('failedCount', () => {
    it('returns { count: 0 } when the caller has no tenant', async () => {
      noTenant();
      expect(await service.failedCount('c-1')).toEqual({ count: 0 });
      expect(count).not.toHaveBeenCalled();
    });

    it('counts only the caller’s own failed attempts within the window', async () => {
      withTenant();
      count.mockResolvedValue(4);
      const result = await service.failedCount('c-1', 30);
      expect(result).toEqual({ count: 4 });
      const where = count.mock.calls[0][0].where;
      expect(where.user_id).toBe('c-1');
      expect(where.tenant_id).toBe('t-1');
      expect(where.success).toBe(false);
      expect(where.created_at.gte).toBeInstanceOf(Date);
    });

    it('uses the default 30-minute window when none supplied', async () => {
      withTenant();
      count.mockResolvedValue(0);
      const before = Date.now() - 31 * 60_000;
      await service.failedCount('c-1');
      const gte = count.mock.calls[0][0].where.created_at.gte as Date;
      const after = Date.now() - 29 * 60_000;
      expect(gte.getTime()).toBeGreaterThan(before);
      expect(gte.getTime()).toBeLessThan(after);
    });
  });
});
