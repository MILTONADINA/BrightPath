import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { DisciplinaryIncidentsService } from './disciplinary-incidents.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Direct branch coverage for DisciplinaryIncidentsService — exercises the
 * conditional arms that the facade spec leaves uncovered:
 *   - assertIncidentInTenant: found arm (no throw) + not-found arm (404)
 *   - findAllIncidents: the toDate-only branch (line 64 `||` second arm,
 *     line 66 false / line 67 true) and the no-filters baseline
 *   - completeAction: the optional `notes` default (undefined) arm
 *   - updateAction success arm
 */
describe('DisciplinaryIncidentsService (direct branch coverage)', () => {
  let service: DisciplinaryIncidentsService;

  const prisma = {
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
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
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
    prisma.behavior_incidents.count.mockResolvedValue(0);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createAction → assertIncidentInTenant', () => {
    it('creates the action when the incident is found in-tenant (found arm, no throw)', async () => {
      prisma.behavior_incidents.findFirst.mockResolvedValue({ id: 'i-1' });
      prisma.discipline_actions.create.mockResolvedValue({ id: 'da-1' });

      const result = await service.createAction({
        tenant_id: 'tenant-1',
        incident_id: 'i-1',
        action_type: 'detention',
      } as any);

      expect(result.id).toBe('da-1');
      expect(prisma.behavior_incidents.findFirst).toHaveBeenCalledWith({
        where: { id: 'i-1', tenant_id: 'tenant-1', deleted_at: null },
        select: { id: true },
      });
    });

    it('throws 404 and never creates when the incident is foreign/soft-deleted (not-found arm)', async () => {
      prisma.behavior_incidents.findFirst.mockResolvedValue(null);

      await expect(
        service.createAction({
          tenant_id: 'tenant-1',
          incident_id: 'foreign',
          action_type: 'detention',
        } as any),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.discipline_actions.create).not.toHaveBeenCalled();
    });
  });

  describe('findAllIncidents date-range branches', () => {
    it('applies only the lte bound when toDate is set but fromDate is absent (line 67 true / line 66 false)', async () => {
      prisma.behavior_incidents.findMany.mockResolvedValue([]);
      const toDate = new Date('2026-12-31');

      await service.findAllIncidents('tenant-1', { toDate });

      const where = prisma.behavior_incidents.findMany.mock.calls[0][0].where;
      expect(where.incident_date).toEqual({ lte: toDate });
    });

    it('does not set incident_date when no date filters are supplied (line 64 both arms false)', async () => {
      prisma.behavior_incidents.findMany.mockResolvedValue([]);

      await service.findAllIncidents('tenant-1', {});

      const where = prisma.behavior_incidents.findMany.mock.calls[0][0].where;
      expect(where.incident_date).toBeUndefined();
      expect(where).toMatchObject({ tenant_id: 'tenant-1', deleted_at: null });
    });
  });

  describe('completeAction notes default', () => {
    it('passes notes through when supplied', async () => {
      prisma.discipline_actions.findFirst.mockResolvedValue({ id: 'da-1' });
      prisma.discipline_actions.update.mockResolvedValue({ id: 'da-1' });

      await service.completeAction('da-1', 'tenant-1', 'Resolved');

      expect(prisma.discipline_actions.update).toHaveBeenCalledWith({
        where: { id: 'da-1' },
        data: expect.objectContaining({ completed: true, notes: 'Resolved' }),
      });
    });

    it('defaults notes to undefined when omitted (optional-param arm)', async () => {
      prisma.discipline_actions.findFirst.mockResolvedValue({ id: 'da-1' });
      prisma.discipline_actions.update.mockResolvedValue({ id: 'da-1' });

      await service.completeAction('da-1', 'tenant-1');

      expect(prisma.discipline_actions.update).toHaveBeenCalledWith({
        where: { id: 'da-1' },
        data: expect.objectContaining({ completed: true, notes: undefined }),
      });
    });

    it('throws 404 when the action does not exist', async () => {
      prisma.discipline_actions.findFirst.mockResolvedValue(null);

      await expect(
        service.completeAction('bad', 'tenant-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('updateAction', () => {
    it('updates after finding the action (found arm)', async () => {
      prisma.discipline_actions.findFirst.mockResolvedValue({ id: 'da-1' });
      prisma.discipline_actions.update.mockResolvedValue({ id: 'da-1' });

      const result = await service.updateAction('da-1', 'tenant-1', {
        notes: 'x',
      } as any);

      expect(result.id).toBe('da-1');
    });

    it('throws 404 when the action is missing (not-found arm)', async () => {
      prisma.discipline_actions.findFirst.mockResolvedValue(null);

      await expect(
        service.updateAction('bad', 'tenant-1', {} as any),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
