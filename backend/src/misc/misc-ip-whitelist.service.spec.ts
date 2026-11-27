import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { MiscIpWhitelistService } from './misc-ip-whitelist.service';
import { RANGE_SCAN_BATCH } from './misc-ip-whitelist-match.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * F0956 — the tenant IP allowlist accepts "IP address or CIDR"
 * (CreateIpWhitelistDto) but was evaluated with SQL string equality, so every
 * range an operator stored was dead, and any un-evaluable string could be
 * saved as though it protected something.
 */
describe('MiscIpWhitelistService — allowlist evaluation (F0956)', () => {
  let service: MiscIpWhitelistService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    ip_whitelist: {
      findMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MiscIpWhitelistService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MiscIpWhitelistService);
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-fix-1' });
  });

  describe('check', () => {
    it('REGRESSION: an address inside a stored CIDR entry is allowlisted', async () => {
      // No exact-host row exists — only the range the operator actually saved.
      prisma.ip_whitelist.findFirst.mockResolvedValue(null);
      prisma.ip_whitelist.findMany.mockResolvedValue([
        { id: 'rule-cidr-fixture', ip_address: '203.0.113.0/24' },
      ]);

      const res = await service.check('u1', '203.0.113.7');

      expect(res.isWhitelisted).toBe(true);
    });

    it('REGRESSION: the CIDR scan is scoped to the caller tenant and to live entries', async () => {
      prisma.ip_whitelist.findFirst.mockResolvedValue(null);
      prisma.ip_whitelist.findMany.mockResolvedValue([]);

      await service.check('u1', '203.0.113.7');

      expect(prisma.ip_whitelist.findMany).toHaveBeenCalledTimes(1);
      const args = prisma.ip_whitelist.findMany.mock.calls[0][0];
      expect(args.where).toMatchObject({
        tenant_id: 'tenant-fix-1',
        is_active: true,
        ip_address: { contains: '/' },
      });
      // Expiry is part of the WHERE, so a lapsed rule cannot allow anything.
      expect(args.where.OR).toEqual([
        { expires_at: null },
        { expires_at: { gt: expect.any(Date) } },
      ]);
    });

    it('REGRESSION: an IPv4 peer reported in mapped form matches its IPv4 range', async () => {
      prisma.ip_whitelist.findFirst.mockResolvedValue(null);
      prisma.ip_whitelist.findMany.mockResolvedValue([
        { id: 'rule-cidr-fixture', ip_address: '203.0.113.0/24' },
      ]);

      const res = await service.check('u1', '::ffff:203.0.113.7');

      expect(res.isWhitelisted).toBe(true);
    });

    it('REGRESSION: the range scan is exhausted, not capped at one page', async () => {
      prisma.ip_whitelist.findFirst.mockResolvedValue(null);
      const fullPage = Array.from({ length: RANGE_SCAN_BATCH }, (_, i) => ({
        id: `filler-${i}`,
        ip_address: `198.18.${i % 200}.0/32`,
      }));
      prisma.ip_whitelist.findMany
        .mockResolvedValueOnce(fullPage)
        .mockResolvedValueOnce([
          { id: 'rule-late-fixture', ip_address: '203.0.113.0/24' },
        ]);

      const res = await service.check('u1', '203.0.113.7');

      expect(res.isWhitelisted).toBe(true);
      expect(prisma.ip_whitelist.findMany).toHaveBeenCalledTimes(2);
      expect(prisma.ip_whitelist.findMany.mock.calls[1][0]).toMatchObject({
        cursor: { id: `filler-${RANGE_SCAN_BATCH - 1}` },
        skip: 1,
      });
    });

    it('REGRESSION: the answer states that no request guard consults the list', async () => {
      prisma.ip_whitelist.findFirst.mockResolvedValue({ id: 'exact-fixture' });

      const res = await service.check('u1', '198.51.100.9');

      expect(res.enforced_on_requests).toBe(false);
    });

    it('PRESERVATION: an exact host entry still resolves in SQL without a range scan', async () => {
      prisma.ip_whitelist.findFirst.mockResolvedValue({ id: 'exact-fixture' });

      const res = await service.check('u1', '198.51.100.9');

      expect(res.isWhitelisted).toBe(true);
      expect(prisma.ip_whitelist.findMany).not.toHaveBeenCalled();
    });

    it('PRESERVATION: an address covered by nothing is still not allowlisted', async () => {
      prisma.ip_whitelist.findFirst.mockResolvedValue(null);
      prisma.ip_whitelist.findMany.mockResolvedValue([]);

      const res = await service.check('u1', '192.0.2.99');

      expect(res.isWhitelisted).toBe(false);
    });

    it('PRESERVATION: an address OUTSIDE a stored range is not allowlisted', async () => {
      prisma.ip_whitelist.findFirst.mockResolvedValue(null);
      prisma.ip_whitelist.findMany.mockResolvedValue([
        { id: 'rule-cidr-fixture', ip_address: '203.0.113.0/24' },
      ]);

      const res = await service.check('u1', '203.0.114.7');

      expect(res.isWhitelisted).toBe(false);
    });

    it('PRESERVATION: the exact-match query still carries the tenant and the queried literal', async () => {
      prisma.ip_whitelist.findFirst.mockResolvedValue(null);
      prisma.ip_whitelist.findMany.mockResolvedValue([]);

      await service.check('u1', '198.51.100.9');

      const args = prisma.ip_whitelist.findFirst.mock.calls[0][0];
      expect(args.where.tenant_id).toBe('tenant-fix-1');
      expect(args.where.is_active).toBe(true);
      expect(args.where.ip_address.in).toContain('198.51.100.9');
    });

    it('PRESERVATION: a legacy non-canonical stored host is still matched by its literal', async () => {
      // Rows written before canonicalisation keep whatever text was submitted.
      prisma.ip_whitelist.findFirst.mockResolvedValue(null);
      prisma.ip_whitelist.findMany.mockResolvedValue([]);

      await service.check('u1', '2001:DB8:0:0:0:0:0:1');

      const literals =
        prisma.ip_whitelist.findFirst.mock.calls[0][0].where.ip_address.in;
      expect(literals).toContain('2001:DB8:0:0:0:0:0:1');
      expect(literals).toContain('2001:db8::1');
    });
  });

  describe('create', () => {
    it('REGRESSION: an un-evaluable rule is rejected instead of stored as a dead entry', async () => {
      await expect(
        service.create('u1', { ip_address: '192.168.1' } as never),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.ip_whitelist.create).not.toHaveBeenCalled();
      expect(prisma.ip_whitelist.update).not.toHaveBeenCalled();
    });

    it('REGRESSION: a hostname is rejected rather than allowlisted', async () => {
      await expect(
        service.create('u1', { ip_address: 'office.example.com' } as never),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.ip_whitelist.create).not.toHaveBeenCalled();
    });

    it('REGRESSION: a CIDR entry is stored in canonical, host-bits-masked form', async () => {
      prisma.ip_whitelist.findFirst.mockResolvedValue(null);
      prisma.ip_whitelist.create.mockResolvedValue({ id: 'created-fixture' });

      await service.create('u1', { ip_address: '203.0.113.55/24' } as never);

      expect(prisma.ip_whitelist.create.mock.calls[0][0].data.ip_address).toBe(
        '203.0.113.0/24',
      );
    });

    it('REGRESSION: two spellings of one IPv6 host collapse onto the same natural key', async () => {
      prisma.ip_whitelist.findFirst.mockResolvedValue({ id: 'existing-ip' });
      prisma.ip_whitelist.update.mockResolvedValue({ id: 'existing-ip' });

      await service.create('u1', {
        ip_address: '2001:DB8:0:0:0:0:0:1',
      } as never);

      expect(prisma.ip_whitelist.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-fix-1', ip_address: '2001:db8::1' },
        select: { id: true },
      });
      expect(prisma.ip_whitelist.create).not.toHaveBeenCalled();
    });

    it('PRESERVATION: a plain IPv4 host is still stored verbatim with its metadata', async () => {
      prisma.ip_whitelist.findFirst.mockResolvedValue(null);
      prisma.ip_whitelist.create.mockResolvedValue({ id: 'created-fixture' });

      const res = await service.create('u1', {
        ip_address: '1.2.3.4',
        description: 'office',
        expires_at: '2027-01-01T00:00:00.000Z',
      } as never);

      expect(res).toEqual({ id: 'created-fixture' });
      const data = prisma.ip_whitelist.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: 'tenant-fix-1',
        ip_address: '1.2.3.4',
        description: 'office',
        is_active: true,
      });
      expect(data.expires_at).toBeInstanceOf(Date);
    });
  });
});
