import { Test, TestingModule } from '@nestjs/testing';
import { UnprocessableEntityException } from '@nestjs/common';
import { DisciplinaryHearingsService } from './disciplinary-hearings.service';
import { PrismaService } from '../prisma/prisma.service';

describe('DisciplinaryHearingsService', () => {
  let service: DisciplinaryHearingsService;

  const mockPrismaService = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
    },
    profiles: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    conduct_appeals: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    conduct_conflict_checks: {
      findFirst: jest.fn().mockResolvedValue({ conflict_declared: false }),
    },
    conduct_hearing_allegation_decisions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    conduct_appeal_decisions: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    // FR-007 / FR-015: the school's policy permits the suspension sanction type.
    conduct_policy_versions: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ allowed_outcome_types: ['suspension'] }),
    },
    disciplinary_hearings: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
    },
    disciplinary_sanctions: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    behavior_incidents: {
      findFirst: jest.fn(),
    },
    students: {
      findFirst: jest.fn(),
    },
    public_users: {
      findFirst: jest.fn(),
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
    mockPrismaService.disciplinary_hearings.count.mockResolvedValue(0);
    mockPrismaService.disciplinary_sanctions.count.mockResolvedValue(0);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // R8-10/R8-11: scheduleHearing/createSanction must validate every
  // client-supplied FK (incident_id/student_id/hearing_id) against the caller's
  // tenant BEFORE the create — otherwise a tenant-A admin can attach a child row
  // to tenant-B's incident/student and the list include join leaks B's PII.
  describe('scheduleHearing (R8-10/R8-11 cross-tenant FK on create)', () => {
    it('rejects a hearing referencing an incident outside the tenant', async () => {
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue(null);

      await expect(
        service.scheduleHearing({
          tenant_id: 'tenant-a',
          incident_id: 'incident-of-tenant-b',
        } as never),
      ).rejects.toThrow('Incident not found');

      // The create must NOT run when the FK fails ownership.
      expect(
        mockPrismaService.disciplinary_hearings.create,
      ).not.toHaveBeenCalled();
      // The ownership check is tenant-scoped and live-only (deleted_at: null).
      expect(
        mockPrismaService.behavior_incidents.findFirst,
      ).toHaveBeenCalledWith({
        where: {
          id: 'incident-of-tenant-b',
          tenant_id: 'tenant-a',
          deleted_at: null,
        },
        select: { id: true },
      });
    });

    it('creates the hearing once the incident is owned by the tenant', async () => {
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue({
        id: 'incident-1',
      });
      mockPrismaService.disciplinary_hearings.create.mockResolvedValue({
        id: 'hearing-1',
      });

      const result = await service.scheduleHearing({
        tenant_id: 'tenant-a',
        incident_id: 'incident-1',
      } as never);

      expect(result).toEqual({ id: 'hearing-1' });
      expect(mockPrismaService.disciplinary_hearings.create).toHaveBeenCalled();
    });

    it('rejects a presider outside the hearing tenant', async () => {
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue({
        id: 'incident-1',
      });
      mockPrismaService.public_users.findFirst.mockResolvedValue(null);

      await expect(
        service.scheduleHearing({
          tenant_id: 'tenant-a',
          incident_id: 'incident-1',
          presided_by: 'user-of-tenant-b',
        } as never),
      ).rejects.toThrow('Presider not found');

      expect(mockPrismaService.public_users.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'user-of-tenant-b',
          tenant_id: 'tenant-a',
          deleted_at: null,
        },
        select: { id: true },
      });
      expect(
        mockPrismaService.disciplinary_hearings.create,
      ).not.toHaveBeenCalled();
    });

    it('creates a hearing for a live presider in the tenant', async () => {
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue({
        id: 'incident-1',
      });
      mockPrismaService.public_users.findFirst.mockResolvedValue({
        id: 'presider-1',
      });
      mockPrismaService.disciplinary_hearings.create.mockResolvedValue({
        id: 'hearing-1',
      });

      await expect(
        service.scheduleHearing({
          tenant_id: 'tenant-a',
          incident_id: 'incident-1',
          presided_by: 'presider-1',
        } as never),
      ).resolves.toEqual({ id: 'hearing-1' });
    });

    // R73: disciplinary_hearings.hearing_time is @db.Time(6). A bare "HH:mm"
    // must be converted to a full Date before the create or Prisma 500s.
    it('converts a bare HH:mm hearing_time to a Date for prisma', async () => {
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue({
        id: 'incident-1',
      });
      mockPrismaService.disciplinary_hearings.create.mockResolvedValue({
        id: 'hearing-1',
      });

      await service.scheduleHearing({
        tenant_id: 'tenant-a',
        incident_id: 'incident-1',
        hearing_time: '10:00',
      } as never);

      const arg =
        mockPrismaService.disciplinary_hearings.create.mock.calls[0][0];
      expect(arg.data.hearing_time).toBeInstanceOf(Date);
      expect(arg.data.hearing_time.toISOString()).toBe(
        '1970-01-01T10:00:00.000Z',
      );
    });

    it('leaves hearing_time undefined when not supplied', async () => {
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue({
        id: 'incident-1',
      });
      mockPrismaService.disciplinary_hearings.create.mockResolvedValue({
        id: 'hearing-1',
      });

      await service.scheduleHearing({
        tenant_id: 'tenant-a',
        incident_id: 'incident-1',
      } as never);

      const arg =
        mockPrismaService.disciplinary_hearings.create.mock.calls[0][0];
      expect(arg.data.hearing_time).toBeUndefined();
    });
  });

  describe('createSanction (R8-10 cross-tenant FK on create)', () => {
    it('rejects a sanction referencing an incident outside the tenant', async () => {
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue(null);

      await expect(
        service.createSanction({
          tenant_id: 'tenant-a',
          incident_id: 'incident-of-tenant-b',
          student_id: 'student-1',
        } as never),
      ).rejects.toThrow('Incident not found');

      expect(
        mockPrismaService.disciplinary_sanctions.create,
      ).not.toHaveBeenCalled();
    });

    it('rejects a sanction referencing a student outside the tenant', async () => {
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue({
        id: 'incident-1',
      });
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.createSanction({
          tenant_id: 'tenant-a',
          incident_id: 'incident-1',
          student_id: 'student-of-tenant-b',
        } as never),
      ).rejects.toThrow(/not found/);

      expect(
        mockPrismaService.disciplinary_sanctions.create,
      ).not.toHaveBeenCalled();
    });

    it('rejects a sanction referencing a hearing outside the tenant', async () => {
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue({
        id: 'incident-1',
      });
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 'student-1',
      });
      mockPrismaService.disciplinary_hearings.findFirst.mockResolvedValue(null);

      await expect(
        service.createSanction({
          tenant_id: 'tenant-a',
          incident_id: 'incident-1',
          student_id: 'student-1',
          hearing_id: 'hearing-of-tenant-b',
        } as never),
      ).rejects.toThrow('Hearing not found');

      expect(
        mockPrismaService.disciplinary_sanctions.create,
      ).not.toHaveBeenCalled();
    });

    it('creates the sanction once all FKs are owned by the tenant', async () => {
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue({
        id: 'incident-1',
      });
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 'student-1',
        organization_id: 'org-1',
      });
      mockPrismaService.profiles.findFirst.mockResolvedValue({
        id: 'approver-1',
      });
      // US-60.5 / FR-012: the finding must be final and substantiated, with no
      // appeal filed against it.
      mockPrismaService.disciplinary_hearings.findFirst.mockResolvedValue({
        id: 'hearing-1',
        is_final: true,
        decision: 'substantiated',
      });
      mockPrismaService.conduct_appeals.findMany.mockResolvedValue([]);
      mockPrismaService.disciplinary_sanctions.create.mockResolvedValue({
        id: 'sanction-1',
      });

      const result = await service.createSanction({
        tenant_id: 'tenant-a',
        incident_id: 'incident-1',
        student_id: 'student-1',
        hearing_id: 'hearing-1',
        sanction_type: 'suspension',
        approved_by: 'approver-1',
        imposed_by: 'executor-1',
      } as never);

      expect(result).toEqual({ id: 'sanction-1' });
      expect(
        mockPrismaService.disciplinary_sanctions.create,
      ).toHaveBeenCalled();
    });

    it('refuses a sanction with no hearing_id (fail closed, no finding)', async () => {
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue({
        id: 'incident-1',
      });
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 'student-1',
      });

      await expect(
        service.createSanction({
          tenant_id: 'tenant-a',
          incident_id: 'incident-1',
          student_id: 'student-1',
        } as never),
      ).rejects.toThrow(UnprocessableEntityException);

      expect(
        mockPrismaService.disciplinary_hearings.findFirst,
      ).not.toHaveBeenCalled();
      expect(
        mockPrismaService.disciplinary_sanctions.create,
      ).not.toHaveBeenCalled();
    });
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

    it('should merge the studentId filter into the parent-incident relation', async () => {
      mockPrismaService.disciplinary_hearings.findMany.mockResolvedValue([]);

      await service.findHearings('tenant-3', { studentId: 'stu-7' });

      const arg =
        mockPrismaService.disciplinary_hearings.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 'tenant-3',
        // studentId must merge in without dropping the soft-delete predicate.
        behavior_incidents: { deleted_at: null, student_id: 'stu-7' },
      });
    });

    it('should map the advertised status filter onto decision', async () => {
      mockPrismaService.disciplinary_hearings.findMany.mockResolvedValue([]);

      await service.findHearings('tenant-4', { status: 'resolved' });

      const arg =
        mockPrismaService.disciplinary_hearings.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 'tenant-4',
        behavior_incidents: { deleted_at: null },
        decision: 'resolved',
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

  describe('updateSanction terminal-state guard', () => {
    // R46: `completed` is terminal (owned by completeSanction's CAS). The generic
    // UpdateSanctionDto exposes a free `status`, so a PATCH {status:'active'} must
    // NOT be allowed to reopen a completed sanction via the bare update.
    it('refuses to reopen a completed sanction to active', async () => {
      const { BadRequestException } = require('@nestjs/common');
      mockPrismaService.disciplinary_sanctions.findFirst.mockResolvedValue({
        id: 's1',
        tenant_id: 'tenant-1',
        status: 'completed',
      });
      await expect(
        service.updateSanction('s1', 'tenant-1', { status: 'active' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(
        mockPrismaService.disciplinary_sanctions.update,
      ).not.toHaveBeenCalled();
    });

    it('allows benign non-status edits on a completed sanction', async () => {
      mockPrismaService.disciplinary_sanctions.findFirst.mockResolvedValue({
        id: 's1',
        tenant_id: 'tenant-1',
        status: 'completed',
      });
      mockPrismaService.disciplinary_sanctions.update.mockResolvedValue({
        id: 's1',
      });
      await service.updateSanction('s1', 'tenant-1', { notes: 'appeal filed' });
      expect(
        mockPrismaService.disciplinary_sanctions.update,
      ).toHaveBeenCalled();
    });

    it('allows a status change on a non-terminal sanction', async () => {
      mockPrismaService.disciplinary_sanctions.findFirst.mockResolvedValue({
        id: 's1',
        tenant_id: 'tenant-1',
        status: 'active',
      });
      mockPrismaService.disciplinary_sanctions.update.mockResolvedValue({
        id: 's1',
      });
      await service.updateSanction('s1', 'tenant-1', { status: 'completed' });
      expect(
        mockPrismaService.disciplinary_sanctions.update,
      ).toHaveBeenCalled();
    });
  });
});
