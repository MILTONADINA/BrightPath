import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { SecurityIncidentsService } from './security-incidents.service';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = 'tenant-1';
const USER = 'user-1';

describe('SecurityIncidentsService', () => {
  let service: SecurityIncidentsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    security_incidents: {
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
      security_incidents: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ id: 'i1' }),
        update: jest.fn().mockResolvedValue({ id: 'i1' }),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecurityIncidentsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(SecurityIncidentsService);
  });

  afterEach(() => jest.clearAllMocks());

  const dto = () => ({
    id: '20000000-0000-4000-8000-000000000001',
    incident_type: 'theft',
    severity: 'high',
    title: 'Stolen laptop',
    description: 'A laptop was reported missing from the lab',
    location: 'Computer Lab',
  });

  describe('create', () => {
    it('derives tenant + reported_by from the caller and creates', async () => {
      await service.create(dto(), USER);
      const data = prisma.security_incidents.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: TENANT,
        reported_by: USER,
        incident_type: 'theft',
        severity: 'high',
        title: 'Stolen laptop',
        location: 'Computer Lab',
        status: 'open',
        witnesses: [],
        persons_involved: [],
      });
      expect(data.occurred_at).toBeInstanceOf(Date);
      expect(data.created_at).toBeInstanceOf(Date);
      expect(data.updated_at).toBeInstanceOf(Date);
    });

    it('rejects when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(service.create(dto(), USER)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('uses the supplied occurred_at when provided', async () => {
      const when = '2026-01-01T08:00:00.000Z';
      await service.create({ ...dto(), occurred_at: when }, USER);
      const data = prisma.security_incidents.create.mock.calls[0][0].data;
      expect(data.occurred_at).toEqual(new Date(when));
    });

    it('R77: idempotent replay is a NO-OP — returns the existing row, never overwrites investigation state', async () => {
      // Server-side state after a supervisor resolved + investigated it.
      const resolved = {
        id: 'fixed-id',
        status: 'resolved',
        witnesses: ['w1'],
        persons_involved: ['p1'],
        action_taken: 'Detained and reported',
      };
      prisma.security_incidents.findFirst.mockResolvedValue(resolved);
      const result = await service.create({ ...dto(), id: 'fixed-id' }, USER);
      // The replay must NOT reopen ('open') or wipe the investigation arrays.
      expect(result).toBe(resolved);
      expect(prisma.security_incidents.update).not.toHaveBeenCalled();
      expect(prisma.security_incidents.create).not.toHaveBeenCalled();
    });

    it('idempotent replay: creates with the supplied id when new', async () => {
      prisma.security_incidents.findFirst.mockResolvedValue(null);
      await service.create({ ...dto(), id: 'fixed-id' }, USER);
      const data = prisma.security_incidents.create.mock.calls[0][0].data;
      expect(data.id).toBe('fixed-id');
      expect(data.tenant_id).toBe(TENANT);
    });

    it('returns the reporter-owned winner when concurrent creates collide', async () => {
      const winner = {
        id: dto().id,
        tenant_id: TENANT,
        reported_by: USER,
        title: 'Stolen laptop',
      };
      prisma.security_incidents.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(winner);
      prisma.security_incidents.create.mockRejectedValue({ code: 'P2002' });

      await expect(service.create(dto(), USER)).resolves.toBe(winner);
      expect(prisma.security_incidents.findFirst).toHaveBeenLastCalledWith({
        where: { id: dto().id, tenant_id: TENANT, reported_by: USER },
      });
    });

    it('does not resolve a UUID collision to another tenant or reporter', async () => {
      prisma.security_incidents.findFirst.mockResolvedValue(null);
      prisma.security_incidents.create.mockRejectedValue({ code: 'P2002' });

      await expect(service.create(dto(), USER)).rejects.toMatchObject({
        code: 'P2002',
      });
    });

    it('threads action_taken through', async () => {
      await service.create(
        { ...dto(), action_taken: 'reported to police' },
        USER,
      );
      const data = prisma.security_incidents.create.mock.calls[0][0].data;
      expect(data.action_taken).toBe('reported to police');
    });
  });

  describe('list', () => {
    it('scopes to the tenant and paginates', async () => {
      prisma.security_incidents.findMany.mockResolvedValue([{ id: 'i1' }]);
      prisma.security_incidents.count.mockResolvedValue(1);
      const res = await service.list(USER, { page: 2, limit: 10 });
      expect(prisma.security_incidents.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: TENANT },
          orderBy: [{ occurred_at: 'desc' }, { id: 'desc' }],
          skip: 10,
          take: 10,
        }),
      );
      expect(res.meta).toEqual({ total: 1, page: 2, limit: 10 });
    });

    it('applies default pagination', async () => {
      await service.list(USER, {});
      expect(prisma.security_incidents.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: TENANT },
          skip: 0,
          take: 25,
        }),
      );
    });
  });
});
