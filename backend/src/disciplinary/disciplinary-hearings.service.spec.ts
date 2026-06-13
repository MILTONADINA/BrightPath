import { Test, TestingModule } from '@nestjs/testing';
import { DisciplinaryHearingsService } from './disciplinary-hearings.service';
import { PrismaService } from '../prisma/prisma.service';

describe('DisciplinaryHearingsService', () => {
  let service: DisciplinaryHearingsService;

  const mockPrismaService = {
    disciplinary_hearings: {
      findMany: jest.fn(),
    },
    disciplinary_sanctions: {
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DisciplinaryHearingsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<DisciplinaryHearingsService>(
      DisciplinaryHearingsService,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findHearings', () => {
    // R6-04: behavior_incidents is soft-deleted (deleted_at). The parent FK is
    // required to-one, so the deleted incident can't be filtered inside the
    // include — hearings whose parent incident was soft-deleted are dropped at
    // the top-level where so the deleted record's PII never surfaces.
    it('should drop hearings whose parent incident is soft-deleted', async () => {
      mockPrismaService.disciplinary_hearings.findMany.mockResolvedValue([]);

      await service.findHearings('tenant-1');

      const arg =
        mockPrismaService.disciplinary_hearings.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 'tenant-1',
        behavior_incidents: { deleted_at: null },
      });
    });

    it('should keep the soft-delete predicate alongside the incident filter', async () => {
      mockPrismaService.disciplinary_hearings.findMany.mockResolvedValue([]);

      await service.findHearings('tenant-2', { incidentId: 'inc-9' });

      const arg =
        mockPrismaService.disciplinary_hearings.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 'tenant-2',
        behavior_incidents: { deleted_at: null },
        incident_id: 'inc-9',
      });
    });
  });

  describe('findSanctions', () => {
    // R6-04: a soft-deleted parent incident must not leak via a sanction's
    // behavior_incidents include either — drop the sanction at the top-level
    // where.
    it('should drop sanctions whose parent incident is soft-deleted', async () => {
      mockPrismaService.disciplinary_sanctions.findMany.mockResolvedValue([]);

      await service.findSanctions('tenant-1');

      const arg =
        mockPrismaService.disciplinary_sanctions.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 'tenant-1',
        behavior_incidents: { deleted_at: null },
      });
      expect(arg.include.behavior_incidents).toBe(true);
    });
  });
});
