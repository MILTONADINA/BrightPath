import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { SecurityRoundsService } from './security-rounds.service';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';

jest.mock('../common/tenant-timezone.util', () => {
  const actual = jest.requireActual('../common/tenant-timezone.util');
  return { ...actual, resolveTenantTimezone: jest.fn() };
});

const mockResolveTz = resolveTenantTimezone as jest.Mock;

const TENANT = 'tenant-1';
const USER = 'user-1';

describe('SecurityRoundsService', () => {
  let service: SecurityRoundsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    security_rounds: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      security_rounds: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ id: 'r1' }),
        update: jest.fn().mockResolvedValue({ id: 'r1' }),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecurityRoundsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(SecurityRoundsService);
    mockResolveTz.mockResolvedValue('UTC');
  });

  afterEach(() => jest.clearAllMocks());

  const dto = () => ({
    id: '10000000-0000-4000-8000-000000000001',
    checkpoint: 'Main Gate',
  });

  describe('create', () => {
    it('derives tenant + officer_id from the caller and creates', async () => {
      await service.create(dto(), USER);
      const data = prisma.security_rounds.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: TENANT,
        officer_id: USER,
        checkpoint: 'Main Gate',
        status: 'clear',
      });
    });

    it('rejects when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(service.create(dto(), USER)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    // R78: fixture now carries officer_id — a replay is the SAME officer
    // re-sending their own round (what round_save_service.dart actually does).
    // The bare {id} fixture silently exercised the pre-fix contract in which
    // ANY caller could overwrite ANY round.
    it('idempotent replay: updates an existing round with the same id', async () => {
      prisma.security_rounds.findFirst.mockResolvedValue({
        id: 'fixed-id',
        officer_id: USER,
      });
      await service.create({ ...dto(), id: 'fixed-id' }, USER, ['security']);
      expect(prisma.security_rounds.update).toHaveBeenCalled();
      expect(prisma.security_rounds.create).not.toHaveBeenCalled();
    });

    // ── R78 per-record ownership (mirrors sync-security-round.runner.ts) ────
    describe('per-record ownership on idempotent replay', () => {
      const OTHER = 'officer-b';

      const foreignRound = () => ({ id: 'b-round', officer_id: OTHER });

      it("rejects a plain officer overwriting another officer's round", async () => {
        prisma.security_rounds.findFirst.mockResolvedValue(foreignRound());
        await expect(
          service.create({ checkpoint: 'Rear Gate', id: 'b-round' }, USER, [
            'security',
          ]),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(prisma.security_rounds.update).not.toHaveBeenCalled();
        expect(prisma.security_rounds.create).not.toHaveBeenCalled();
      });

      it('rejects when the caller has no roles forwarded', async () => {
        prisma.security_rounds.findFirst.mockResolvedValue(foreignRound());
        await expect(
          service.create({ checkpoint: 'Rear Gate', id: 'b-round' }, USER),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(prisma.security_rounds.update).not.toHaveBeenCalled();
      });

      it('fails closed on an unattributed (null officer_id) round', async () => {
        prisma.security_rounds.findFirst.mockResolvedValue({
          id: 'legacy',
          officer_id: null,
        });
        await expect(
          service.create({ checkpoint: 'Rear Gate', id: 'legacy' }, USER, [
            'security',
          ]),
        ).rejects.toBeInstanceOf(ForbiddenException);
      });

      it('allows admin/principal to update any round in the tenant', async () => {
        prisma.security_rounds.findFirst.mockResolvedValue(foreignRound());
        await service.create({ checkpoint: 'Rear Gate', id: 'b-round' }, USER, [
          'admin',
        ]);
        expect(prisma.security_rounds.update).toHaveBeenCalled();
      });

      it('selects officer_id (not just id) on the existence lookup', async () => {
        prisma.security_rounds.findFirst.mockResolvedValue(null);
        await service.create({ ...dto(), id: 'fixed-id' }, USER, ['security']);
        expect(prisma.security_rounds.findFirst).toHaveBeenCalledWith({
          where: { id: 'fixed-id', tenant_id: TENANT },
          select: { id: true, officer_id: true },
        });
      });
    });

    // ── R78 no blind field reset on replay ─────────────────────────────────
    describe('replay does not wipe the existing record', () => {
      beforeEach(() => {
        prisma.security_rounds.findFirst.mockResolvedValue({
          id: 'fixed-id',
          officer_id: USER,
        });
      });

      it("omits status/notes the body didn't supply (keeps 'issue' evidence)", async () => {
        await service.create(
          { checkpoint: 'Rear Gate', id: 'fixed-id' },
          USER,
          ['security'],
        );
        const { data } = prisma.security_rounds.update.mock.calls[0][0];
        expect(data.checkpoint).toBe('Rear Gate');
        expect('status' in data).toBe(false);
        expect('notes' in data).toBe(false);
        expect(data.updated_at).toBeInstanceOf(Date);
      });

      it('never re-stamps officer_id on update', async () => {
        await service.create(
          { checkpoint: 'Rear Gate', id: 'fixed-id' },
          USER,
          ['security'],
        );
        const { data } = prisma.security_rounds.update.mock.calls[0][0];
        expect(data.officer_id).toBeUndefined();
      });

      it('still writes status/notes when the body supplies them', async () => {
        await service.create(
          {
            checkpoint: 'Rear Gate',
            id: 'fixed-id',
            status: 'issue',
            notes: 'lock forced',
          },
          USER,
          ['security'],
        );
        const { data } = prisma.security_rounds.update.mock.calls[0][0];
        expect(data.status).toBe('issue');
        expect(data.notes).toBe('lock forced');
      });
    });

    it('idempotent replay: creates with the supplied id when new', async () => {
      prisma.security_rounds.findFirst.mockResolvedValue(null);
      await service.create({ ...dto(), id: 'fixed-id' }, USER);
      const data = prisma.security_rounds.create.mock.calls[0][0].data;
      expect(data.id).toBe('fixed-id');
      expect(data.tenant_id).toBe(TENANT);
    });

    it('returns the tenant-owned winner when concurrent creates collide', async () => {
      const winner = {
        id: dto().id,
        tenant_id: TENANT,
        officer_id: USER,
        checkpoint: 'Main Gate',
      };
      prisma.security_rounds.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(winner);
      prisma.security_rounds.create.mockRejectedValue({ code: 'P2002' });

      await expect(service.create(dto(), USER)).resolves.toBe(winner);
      expect(prisma.security_rounds.findFirst).toHaveBeenLastCalledWith({
        where: {
          id: dto().id,
          tenant_id: TENANT,
          officer_id: USER,
        },
      });
    });

    it('does not resolve a UUID collision to another tenant or officer', async () => {
      prisma.security_rounds.findFirst.mockResolvedValue(null);
      prisma.security_rounds.create.mockRejectedValue({ code: 'P2002' });

      await expect(service.create(dto(), USER)).rejects.toMatchObject({
        code: 'P2002',
      });
    });

    it('threads optional status + notes through', async () => {
      await service.create(
        { ...dto(), status: 'issue', notes: 'broken lock' },
        USER,
      );
      const data = prisma.security_rounds.create.mock.calls[0][0].data;
      expect(data.status).toBe('issue');
      expect(data.notes).toBe('broken lock');
    });
  });

  describe('list', () => {
    it('scopes to the tenant and paginates', async () => {
      prisma.security_rounds.findMany.mockResolvedValue([{ id: 'r1' }]);
      prisma.security_rounds.count.mockResolvedValue(1);
      const res = await service.list(USER, { page: 2, limit: 10 });
      expect(prisma.security_rounds.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: TENANT },
          orderBy: [{ round_time: 'desc' }, { id: 'desc' }],
          skip: 10,
          take: 10,
        }),
      );
      expect(res.meta).toEqual({ total: 1, page: 2, limit: 10 });
    });

    it('applies default pagination', async () => {
      await service.list(USER, {});
      expect(prisma.security_rounds.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: TENANT },
          skip: 0,
          take: 25,
        }),
      );
    });
  });

  describe('today', () => {
    it('returns the tenant rounds from the start of today', async () => {
      prisma.security_rounds.findMany.mockResolvedValue([{ id: 'r1' }]);
      const res = await service.today(USER);
      const arg = prisma.security_rounds.findMany.mock.calls[0][0];
      expect(arg.where.tenant_id).toBe(TENANT);
      expect(arg.where.round_time.gte).toBeInstanceOf(Date);
      expect(res).toEqual([{ id: 'r1' }]);
    });

    // R75: a non-UTC tenant's "today" boundary must be the tenant-LOCAL
    // midnight expressed as a UTC instant, not server-UTC midnight. For an
    // EAT (UTC+3) tenant local midnight is 21:00 UTC the previous day.
    it('uses the tenant-local day start for a non-UTC tenant', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-06-15T01:00:00Z'));
      mockResolveTz.mockResolvedValue('Africa/Nairobi'); // UTC+3
      prisma.security_rounds.findMany.mockResolvedValue([]);
      await service.today(USER);
      const arg = prisma.security_rounds.findMany.mock.calls[0][0];
      // 2026-06-15 00:00 EAT === 2026-06-14T21:00:00Z
      expect(arg.where.round_time.gte.toISOString()).toBe(
        '2026-06-14T21:00:00.000Z',
      );
      expect(mockResolveTz).toHaveBeenCalledWith(prisma, TENANT);
      jest.useRealTimers();
    });
  });
});
