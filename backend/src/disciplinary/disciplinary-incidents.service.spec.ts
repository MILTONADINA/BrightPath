import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { DisciplinaryIncidentsService } from './disciplinary-incidents.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateActionDto, UpdateActionDto } from './dto/disciplinary.dto';

/**
 * Direct branch coverage for DisciplinaryIncidentsService under the FR-020
 * (feature 60) actor contract: every query takes the server-derived actor and
 * predicates tenant AND the school leaf; every write runs in one transaction
 * with its audit row, and a write that matches no in-scope row is a 404.
 * The caller holds a tenant-wide admin row, so the school part of the leaf is
 * the tenant itself (school-scoped callers: FR-020.legacy-school-scope.spec).
 */
const actor = { tenantId: 'tenant-1', actorId: 'user-1' };
const leaf = {
  tenant_id: 'tenant-1',
  deleted_at: null,
  students: { tenant_id: 'tenant-1' },
};

describe('DisciplinaryIncidentsService (direct branch coverage)', () => {
  let service: DisciplinaryIncidentsService;

  const prisma = {
    user_roles: {
      findMany: jest.fn(),
    },
    audit_logs: { create: jest.fn() },
    behavior_incidents: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    students: {
      findFirst: jest.fn(),
    },
    discipline_actions: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    tenants: {
      findUnique: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DisciplinaryIncidentsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<DisciplinaryIncidentsService>(
      DisciplinaryIncidentsService,
    );
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    prisma.tenants.findUnique.mockResolvedValue({ timezone: 'Africa/Nairobi' });
    prisma.audit_logs.create.mockResolvedValue({});
    prisma.behavior_incidents.count.mockResolvedValue(0);
    prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
      cb(prisma),
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createAction → in-scope incident check', () => {
    const dto: CreateActionDto = {
      incident_id: 'i-1',
      action_type: 'detention',
      action_date: '2026-03-02',
    };

    it('creates the action (with audit) when the incident is in the caller leaf', async () => {
      prisma.behavior_incidents.findFirst.mockResolvedValue({ id: 'i-1' });
      prisma.discipline_actions.create.mockResolvedValue({ id: 'da-1' });

      const result = await service.createAction(actor, dto);

      expect(result.id).toBe('da-1');
      expect(prisma.behavior_incidents.findFirst).toHaveBeenCalledWith({
        where: { id: 'i-1', ...leaf },
        select: { id: true },
      });
      expect(prisma.discipline_actions.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          incident_id: 'i-1',
          assigned_by: 'user-1',
          action_type: 'detention',
          action_date: new Date('2026-03-02'),
        }),
      });
      expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
    });

    it('throws 404 and never creates when the incident is foreign/soft-deleted', async () => {
      prisma.behavior_incidents.findFirst.mockResolvedValue(null);

      await expect(
        service.createAction(actor, { ...dto, incident_id: 'foreign' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.discipline_actions.create).not.toHaveBeenCalled();
      expect(prisma.audit_logs.create).not.toHaveBeenCalled();
    });
  });

  describe('findAllIncidents date-range branches', () => {
    it('applies only the lte bound when toDate is set but fromDate is absent', async () => {
      prisma.behavior_incidents.findMany.mockResolvedValue([]);
      const toDate = new Date('2026-12-31');

      await service.findAllIncidents(actor, { toDate });

      const where = prisma.behavior_incidents.findMany.mock.calls[0][0].where;
      expect(where.incident_date).toEqual({ lte: toDate });
    });

    it('does not set incident_date when no date filters are supplied', async () => {
      prisma.behavior_incidents.findMany.mockResolvedValue([]);

      await service.findAllIncidents(actor, {});

      const where = prisma.behavior_incidents.findMany.mock.calls[0][0].where;
      expect(where.incident_date).toBeUndefined();
      expect(where).toEqual(leaf);
    });
  });

  describe('completeAction notes default', () => {
    const scopedWhere = {
      id: 'da-1',
      tenant_id: 'tenant-1',
      behavior_incidents: leaf,
    };

    it('passes notes through when supplied', async () => {
      prisma.discipline_actions.updateMany.mockResolvedValue({ count: 1 });
      prisma.discipline_actions.findFirst.mockResolvedValue({ id: 'da-1' });

      await service.completeAction('da-1', actor, 'Resolved');

      expect(prisma.discipline_actions.updateMany).toHaveBeenCalledWith({
        where: scopedWhere,
        data: expect.objectContaining({ completed: true, notes: 'Resolved' }),
      });
      expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
    });

    it('defaults notes to undefined when omitted (optional-param arm)', async () => {
      prisma.discipline_actions.updateMany.mockResolvedValue({ count: 1 });
      prisma.discipline_actions.findFirst.mockResolvedValue({ id: 'da-1' });

      await service.completeAction('da-1', actor);

      expect(prisma.discipline_actions.updateMany).toHaveBeenCalledWith({
        where: scopedWhere,
        data: expect.objectContaining({ completed: true, notes: undefined }),
      });
    });

    it('throws 404 (no audit) when no in-scope action matched', async () => {
      prisma.discipline_actions.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.completeAction('bad', actor)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.audit_logs.create).not.toHaveBeenCalled();
    });
  });

  describe('updateAction', () => {
    it('updates the in-scope action and returns the re-read row', async () => {
      prisma.discipline_actions.updateMany.mockResolvedValue({ count: 1 });
      prisma.discipline_actions.findFirst.mockResolvedValue({ id: 'da-1' });
      const dto: UpdateActionDto = { notes: 'x' };

      const result = await service.updateAction('da-1', actor, dto);

      expect(result!.id).toBe('da-1');
      expect(prisma.discipline_actions.updateMany).toHaveBeenCalledWith({
        where: { id: 'da-1', tenant_id: 'tenant-1', behavior_incidents: leaf },
        data: expect.objectContaining({ notes: 'x' }),
      });
      expect(prisma.discipline_actions.findFirst).toHaveBeenCalledWith({
        where: { id: 'da-1', tenant_id: 'tenant-1' },
      });
    });

    it('throws 404 when the action is missing or out of scope', async () => {
      prisma.discipline_actions.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.updateAction('bad', actor, {}),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
