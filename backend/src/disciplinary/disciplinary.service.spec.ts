import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DisciplinaryService } from './disciplinary.service';
import { DisciplinaryIncidentsService } from './disciplinary-incidents.service';
import { DisciplinaryHearingsService } from './disciplinary-hearings.service';
import { DisciplinaryCounselingService } from './disciplinary-counseling.service';
import { DisciplinaryStatsService } from './disciplinary-stats.service';
import { CounselingLegacyAccessService } from '../counseling/counseling-legacy-access.service';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { ConductAllegationDecisionService as F60ConductAllegationDecisionService } from './conduct/conduct-allegation-decision.service';
import { ConductAppealService as F60ConductAppealService } from './conduct/conduct-appeal.service';
import { ConductIntakeService as F60ConductIntakeService } from './conduct/conduct-intake.service';
import { ConductOutcomeObligationService as F60ConductOutcomeObligationService } from './conduct/conduct-outcome-obligation.service';
import { ConductPolicyVersionService as F60ConductPolicyVersionService } from './conduct/conduct-policy-version.service';

const HEARING_DATE = new Date('2026-11-20T00:00:00Z');

/**
 * FR-020 (feature 60): the facade takes the server-derived actor (tenant +
 * principal) and validated DTOs; every query predicates tenant AND the school
 * leaf. The caller holds a tenant-wide admin role row here, so the school part
 * of each leaf is the tenant itself (school-scoped callers:
 * FR-020.legacy-school-scope.spec).
 */
const ACTOR = { tenantId: 'tenant-1', actorId: 'actor-1' };
const actorAs = (actorId: string, tenantId = 'tenant-1') => ({
  tenantId,
  actorId,
});
const studentsOf = (tenantId: string) => ({ tenant_id: tenantId });
// Feature 10 FR-007: the counseling facade methods take the caller with the
// school scope CounselingCapabilityGuard set (the schools holding the
// capability), never a role-derived scope.
const COUNSELING_SCOPE = { tenantWide: false, organizationIds: ['school-1'] };
const callerOf = (actor: { tenantId: string; actorId: string }) => ({
  actor,
  scope: COUNSELING_SCOPE,
});
const CALLER = callerOf(ACTOR);
const counselingStudentsOf = (tenantId: string) => ({
  tenant_id: tenantId,
  organization_id: { in: ['school-1'] },
});
const leafOf = (tenantId: string) => ({
  tenant_id: tenantId,
  deleted_at: null,
  students: studentsOf(tenantId),
});

describe('DisciplinaryService', () => {
  let service: DisciplinaryService;

  const mockPrismaService = {
    user_roles: {
      findMany: jest.fn(),
    },
    audit_logs: {
      create: jest.fn(),
    },
    staff: {
      findFirst: jest.fn(),
    },
    conduct_protective_measures: {
      findFirst: jest.fn(),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
    },
    behavior_incidents: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    students: {
      findFirst: jest.fn(),
    },
    profiles: {
      findFirst: jest.fn(),
    },
    conduct_appeals: {
      findMany: jest.fn().mockResolvedValue([]),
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
    conduct_conflict_checks: {
      findFirst: jest.fn(),
    },
    discipline_actions: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    conduct_hearing_receipts: {
      findMany: jest.fn(),
    },
    conduct_allegations: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    conduct_hearing_allegation_decisions: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
    },
    disciplinary_hearings: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    disciplinary_sanctions: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    counseling_sessions: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    // Runs the write callback against this same mock, so gates and the CAS
    // inside completeSanction's transaction are observed in one client.
    $transaction: jest.fn((cb: (tx: unknown) => unknown): unknown =>
      cb(mockPrismaService),
    ),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DisciplinaryService,
        DisciplinaryIncidentsService,
        DisciplinaryHearingsService,
        DisciplinaryCounselingService,
        DisciplinaryStatsService,
        CounselingLegacyAccessService,
        { provide: AuditService, useValue: { log: jest.fn() } },
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<DisciplinaryService>(DisciplinaryService);
    mockPrismaService.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    mockPrismaService.audit_logs.create.mockResolvedValue({});
    mockPrismaService.behavior_incidents.count.mockResolvedValue(0);
    mockPrismaService.disciplinary_hearings.count.mockResolvedValue(0);
    mockPrismaService.disciplinary_sanctions.count.mockResolvedValue(0);
  });

  afterEach(() => {
    // Reset (not just clear): a refused call must not leave queued Once values
    // for the next test. The literal defaults are re-armed below.
    jest.resetAllMocks();
    mockPrismaService.tenants.findUnique.mockResolvedValue({ timezone: 'UTC' });
    mockPrismaService.conduct_appeals.findMany.mockResolvedValue([]);
    mockPrismaService.conduct_appeal_decisions.findMany.mockResolvedValue([]);
    mockPrismaService.conduct_policy_versions.findFirst.mockResolvedValue({
      allowed_outcome_types: ['suspension'],
    });
    mockPrismaService.conduct_allegations.findMany.mockResolvedValue([]);
    mockPrismaService.conduct_allegations.findFirst.mockResolvedValue(null);
    mockPrismaService.conduct_hearing_allegation_decisions.findFirst.mockResolvedValue(
      null,
    );
    mockPrismaService.conduct_hearing_allegation_decisions.findMany.mockResolvedValue(
      [],
    );
    mockPrismaService.$transaction.mockImplementation(
      (cb: (tx: unknown) => unknown): unknown => cb(mockPrismaService),
    );
  });

  describe('findAllIncidents', () => {
    it('should return all behavior incidents', async () => {
      const mockIncidents = [
        { id: '1', incident_type: 'Late', severity: 'low' },
        { id: '2', incident_type: 'Disruptive', severity: 'medium' },
      ];
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue(
        mockIncidents,
      );

      const result = await service.findAllIncidents(ACTOR);

      expect(result.data).toHaveLength(2);
      // R6-04: list reads must exclude soft-deleted incidents.
      expect(
        mockPrismaService.behavior_incidents.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 'tenant-1',
            deleted_at: null,
          }),
        }),
      );
    });

    it('returns authoritative pages and keeps incident 101 reachable', async () => {
      mockPrismaService.behavior_incidents.count.mockResolvedValue(101);
      mockPrismaService.behavior_incidents.findMany
        .mockResolvedValueOnce(
          Array.from({ length: 100 }, (_, index) => ({
            id: `incident-${index + 1}`,
          })),
        )
        .mockResolvedValueOnce([{ id: 'incident-101' }]);

      const first = await service.findAllIncidents(ACTOR, {
        page: 1,
        limit: 100,
      });
      const second = await service.findAllIncidents(ACTOR, {
        page: 2,
        limit: 100,
      });

      expect(first.meta).toEqual({
        total: 101,
        page: 1,
        limit: 100,
        hasMore: true,
      });
      expect(second.data[0].id).toBe('incident-101');
      expect(
        mockPrismaService.behavior_incidents.findMany,
      ).toHaveBeenLastCalledWith(
        expect.objectContaining({
          orderBy: [{ incident_date: 'desc' }, { id: 'desc' }],
          skip: 100,
          take: 100,
        }),
      );
    });
  });

  describe('getDisciplinaryStats', () => {
    it('should return disciplinary statistics', async () => {
      mockPrismaService.behavior_incidents.count.mockResolvedValue(50);
      mockPrismaService.behavior_incidents.groupBy.mockResolvedValue([]);
      mockPrismaService.disciplinary_sanctions.count.mockResolvedValue(5);
      mockPrismaService.disciplinary_hearings.count.mockResolvedValue(3);
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);

      const result = await service.getDisciplinaryStats(ACTOR);

      expect(result.totalIncidents).toBe(50);
      expect(result.activeSanctions).toBe(5);
      expect(result.totalSanctions).toBe(5);
    });
  });

  describe('createIncident (FR-020 retired pass-through)', () => {
    // FR-020: the pass-through incident create is retired; intake is POST
    // /disciplinary/allegations (provenance, policy and intent required). The
    // R6-31 foreign-student guard now lives there, so no facade path can write
    // an incident row from a client body.
    it('the facade exposes no incident create', () => {
      expect(Reflect.get(service, 'createIncident')).toBeUndefined();
    });

    it('no facade operation can create a behavior incident', () => {
      const ops = Object.getOwnPropertyNames(DisciplinaryService.prototype);
      expect(ops.filter((op) => /create.*incident/i.test(op))).toEqual([]);
      expect(
        mockPrismaService.behavior_incidents.create,
      ).not.toHaveBeenCalled();
    });
  });

  describe('findAllIncidents - filters', () => {
    it('should filter by studentId', async () => {
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);

      await service.findAllIncidents(ACTOR, { studentId: 'student-1' });

      expect(
        mockPrismaService.behavior_incidents.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ student_id: 'student-1' }),
        }),
      );
    });

    it('should filter by severity', async () => {
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);

      await service.findAllIncidents(ACTOR, { severity: 'high' });

      expect(
        mockPrismaService.behavior_incidents.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ severity: 'high' }),
        }),
      );
    });

    it('should filter by status', async () => {
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);

      await service.findAllIncidents(ACTOR, { status: 'resolved' });

      expect(
        mockPrismaService.behavior_incidents.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'resolved' }),
        }),
      );
    });

    it('should filter by incidentType', async () => {
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);

      await service.findAllIncidents(ACTOR, { incidentType: 'Fighting' });

      expect(
        mockPrismaService.behavior_incidents.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ incident_type: 'Fighting' }),
        }),
      );
    });

    it('should filter by date range', async () => {
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);
      const fromDate = new Date('2026-01-01');
      const toDate = new Date('2026-03-31');

      await service.findAllIncidents(ACTOR, { fromDate, toDate });

      expect(
        mockPrismaService.behavior_incidents.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            incident_date: { gte: fromDate, lte: toDate },
          }),
        }),
      );
    });

    it('should filter by fromDate only', async () => {
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);
      const fromDate = new Date('2026-01-01');

      await service.findAllIncidents(ACTOR, { fromDate });

      expect(
        mockPrismaService.behavior_incidents.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            incident_date: { gte: fromDate },
          }),
        }),
      );
    });

    it('should return incidents with discipline_actions included', async () => {
      const mockIncidents = [
        {
          id: 'i-1',
          incident_type: 'Theft',
          students: {
            id: 's-1',
            first_name: 'A',
            last_name: 'B',
            admission_number: 'ADM001',
          },
          discipline_actions: [{ id: 'da-1', action_type: 'detention' }],
        },
      ];
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue(
        mockIncidents,
      );

      const result = await service.findAllIncidents(ACTOR);

      expect(result.data[0].discipline_actions).toHaveLength(1);
      expect(
        mockPrismaService.behavior_incidents.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            users: {
              select: { id: true, first_name: true, last_name: true },
            },
          }),
        }),
      );
    });
  });

  describe('findIncidentById', () => {
    it('should return incident with all relations', async () => {
      const mockIncident = {
        id: 'i-1',
        tenant_id: 'tenant-1',
        students: {
          id: 's-1',
          first_name: 'A',
          last_name: 'B',
          admission_number: 'ADM001',
        },
        discipline_actions: [],
        disciplinary_hearings: [],
        disciplinary_sanctions: [],
      };
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue(
        mockIncident,
      );

      const result = await service.findIncidentById('i-1', ACTOR);

      expect(result.id).toBe('i-1');
      expect(result.disciplinary_sanctions).toEqual([]);
      // R6-04: single-row read must also exclude soft-deleted incidents.
      expect(
        mockPrismaService.behavior_incidents.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          // R6-04 + FR-020: live row, tenant AND the student school leaf.
          where: { id: 'i-1', ...leafOf('tenant-1') },
        }),
      );
    });

    it('should throw NotFoundException when incident not found', async () => {
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue(null);

      await expect(service.findIncidentById('bad-id', ACTOR)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw with descriptive message', async () => {
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue(null);

      await expect(service.findIncidentById('bad-id', ACTOR)).rejects.toThrow(
        'Incident not found',
      );
    });
  });

  describe('updateIncident', () => {
    it('should update the in-scope incident (audited) and return the re-read row', async () => {
      mockPrismaService.behavior_incidents.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue({
        id: 'i-1',
        severity: 'high',
      });

      const result = await service.updateIncident('i-1', ACTOR, {
        severity: 'high',
      });

      expect(result!.severity).toBe('high');
      expect(
        mockPrismaService.behavior_incidents.updateMany,
      ).toHaveBeenCalledWith({
        where: { id: 'i-1', ...leafOf('tenant-1') },
        data: expect.objectContaining({
          severity: 'high',
          updated_at: expect.any(Date),
        }),
      });
      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledTimes(1);
    });

    it('should throw NotFoundException when updating a missing or out-of-scope incident', async () => {
      mockPrismaService.behavior_incidents.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(service.updateIncident('bad-id', ACTOR, {})).rejects.toThrow(
        NotFoundException,
      );
      expect(mockPrismaService.audit_logs.create).not.toHaveBeenCalled();
    });
  });

  describe('deleteIncident (FR-020 retired)', () => {
    // R6-04 + FR-020: DELETE /disciplinary/incidents/:id is retired, so no
    // facade path can soft- or hard-delete an incident and cascade-wipe the
    // linked hearings/sanctions/discipline_actions audit trail.
    it('the facade exposes no incident delete', () => {
      expect(Reflect.get(service, 'deleteIncident')).toBeUndefined();
      const ops = Object.getOwnPropertyNames(DisciplinaryService.prototype);
      expect(ops.filter((op) => /delete/i.test(op))).toEqual([]);
    });

    it('never hard-deletes an incident from any facade write', async () => {
      mockPrismaService.behavior_incidents.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue({
        id: 'i-1',
      });

      await service.updateIncident('i-1', ACTOR, { severity: 'high' });

      expect(
        mockPrismaService.behavior_incidents.deleteMany,
      ).not.toHaveBeenCalled();
      expect(
        mockPrismaService.behavior_incidents.delete,
      ).not.toHaveBeenCalled();
    });
  });

  describe('createSanction', () => {
    // FR-020: the facade forwards the server-derived actor, the validated
    // sanction fields and the named approval; the row is server-built.
    const dto = {
      student_id: 'student-1',
      incident_id: 'incident-1',
      hearing_id: 'hearing-1',
      sanction_type: 'suspension',
      start_date: '2026-11-12',
      duration_days: 3,
    };
    const approval = {
      approvalReference: 'approval-7',
      approverId: 'approver-1',
    };

    function inScopeCase() {
      // R8-10 + FR-020: the incident and student resolve in the caller leaf,
      // and the student is the incident's student.
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue({
        id: 'incident-1',
        student_id: 'student-1',
      });
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 'student-1',
        organization_id: 'org-1',
      });
      mockPrismaService.conduct_hearing_receipts.findMany.mockResolvedValue([]);
    }

    it('should create a disciplinary sanction bound to a final finding and an active approver', async () => {
      inScopeCase();
      // US-60.5 / FR-012: a final, substantiated finding with no appeal.
      mockPrismaService.disciplinary_hearings.findFirst.mockResolvedValue({
        id: 'hearing-1',
        is_final: true,
        decision: 'substantiated',
      });
      mockPrismaService.profiles.findFirst.mockResolvedValue({
        id: 'approver-1',
      });
      // FR-009 / FR-012: the executor (principal-1) holds a cleared executor check.
      mockPrismaService.conduct_conflict_checks.findFirst.mockResolvedValue({
        conflict_declared: false,
      });
      mockPrismaService.disciplinary_sanctions.create.mockResolvedValue({
        id: 'sanction-1',
      });

      const result = await service.createSanction(
        actorAs('principal-1'),
        dto,
        approval,
      );

      expect(result.id).toBe('sanction-1');
      expect(
        mockPrismaService.disciplinary_sanctions.create,
      ).toHaveBeenCalledWith({
        data: {
          tenant_id: 'tenant-1',
          student_id: 'student-1',
          incident_id: 'incident-1',
          hearing_id: 'hearing-1',
          sanction_type: 'suspension',
          start_date: new Date('2026-11-12'),
          end_date: undefined,
          duration_days: 3,
          conditions: undefined,
          notes: undefined,
          approval_reference: 'approval-7',
          approved_by: 'approver-1',
          imposed_by: 'principal-1',
        },
      });
      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledTimes(1);
    });

    it('US-60.5 / FR-007 refuses a sanction with no hearing before any write', async () => {
      inScopeCase();

      await expect(
        service.createSanction(
          actorAs('principal-1'),
          { ...dto, hearing_id: undefined },
          approval,
        ),
      ).rejects.toThrow(UnprocessableEntityException);
      expect(
        mockPrismaService.disciplinary_sanctions.create,
      ).not.toHaveBeenCalled();
    });
  });

  describe('findSanctions', () => {
    it('should return all sanctions for a tenant', async () => {
      const mockSanctions = [
        {
          id: 'sanction-1',
          sanction_type: 'suspension',
          students: {
            id: 's-1',
            first_name: 'A',
            last_name: 'B',
            admission_number: 'ADM001',
          },
          behavior_incidents: {},
        },
      ];
      mockPrismaService.disciplinary_sanctions.findMany.mockResolvedValue(
        mockSanctions,
      );

      const result = await service.findSanctions(ACTOR);

      expect(result.data).toHaveLength(1);
      expect(
        mockPrismaService.disciplinary_sanctions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          // R6-04 + FR-020: sanctions whose parent incident was soft-deleted,
          // or whose student/incident is outside the caller leaf, are dropped.
          where: {
            tenant_id: 'tenant-1',
            students: studentsOf('tenant-1'),
            behavior_incidents: leafOf('tenant-1'),
          },
        }),
      );
    });

    it('returns authoritative pages and keeps sanction 101 reachable', async () => {
      mockPrismaService.disciplinary_sanctions.count.mockResolvedValue(101);
      mockPrismaService.disciplinary_sanctions.findMany
        .mockResolvedValueOnce(
          Array.from({ length: 100 }, (_, index) => ({
            id: `sanction-${index + 1}`,
          })),
        )
        .mockResolvedValueOnce([{ id: 'sanction-101' }]);

      const first = await service.findSanctions(ACTOR, {
        page: 1,
        limit: 100,
      });
      const second = await service.findSanctions(ACTOR, {
        page: 2,
        limit: 100,
      });

      expect(first.meta).toEqual({
        total: 101,
        page: 1,
        limit: 100,
        hasMore: true,
      });
      expect(second.data[0].id).toBe('sanction-101');
    });

    it('should filter by studentId', async () => {
      mockPrismaService.disciplinary_sanctions.findMany.mockResolvedValue([]);

      await service.findSanctions(ACTOR, { studentId: 'student-1' });

      expect(
        mockPrismaService.disciplinary_sanctions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ student_id: 'student-1' }),
        }),
      );
    });

    it('should filter by incidentId', async () => {
      mockPrismaService.disciplinary_sanctions.findMany.mockResolvedValue([]);

      await service.findSanctions(ACTOR, { incidentId: 'incident-1' });

      expect(
        mockPrismaService.disciplinary_sanctions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ incident_id: 'incident-1' }),
        }),
      );
    });

    it('should filter by sanction type', async () => {
      mockPrismaService.disciplinary_sanctions.findMany.mockResolvedValue([]);

      await service.findSanctions(ACTOR, { type: 'expulsion' });

      expect(
        mockPrismaService.disciplinary_sanctions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ sanction_type: 'expulsion' }),
        }),
      );
    });

    it('should filter by status', async () => {
      mockPrismaService.disciplinary_sanctions.findMany.mockResolvedValue([]);

      await service.findSanctions(ACTOR, { status: 'completed' });

      expect(
        mockPrismaService.disciplinary_sanctions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'completed' }),
        }),
      );
    });

    it('should filter active sanctions with OR condition for end_date', async () => {
      mockPrismaService.disciplinary_sanctions.findMany.mockResolvedValue([]);

      await service.findSanctions(ACTOR, { active: true });

      expect(
        mockPrismaService.disciplinary_sanctions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'active',
            OR: [{ end_date: null }, { end_date: { gte: expect.any(Date) } }],
          }),
        }),
      );
    });

    it('should order by start_date desc', async () => {
      mockPrismaService.disciplinary_sanctions.findMany.mockResolvedValue([]);

      await service.findSanctions(ACTOR);

      expect(
        mockPrismaService.disciplinary_sanctions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ start_date: 'desc' }, { id: 'desc' }],
        }),
      );
    });
  });

  describe('updateSanction', () => {
    it('should update the in-scope sanction (audited) and return the re-read row', async () => {
      mockPrismaService.disciplinary_sanctions.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.disciplinary_sanctions.findFirst.mockResolvedValue({
        id: 's-1',
        notes: 'Updated',
      });

      const result = await service.updateSanction('s-1', ACTOR, {
        notes: 'Updated',
      });

      expect(result!.notes).toBe('Updated');
      expect(
        mockPrismaService.disciplinary_sanctions.updateMany,
      ).toHaveBeenCalledWith({
        where: {
          id: 's-1',
          tenant_id: 'tenant-1',
          students: studentsOf('tenant-1'),
          behavior_incidents: leafOf('tenant-1'),
        },
        data: expect.objectContaining({
          notes: 'Updated',
          updated_at: expect.any(Date),
        }),
      });
      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledTimes(1);
    });

    it('should throw NotFoundException when the sanction is missing or out of scope', async () => {
      mockPrismaService.disciplinary_sanctions.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(service.updateSanction('bad-id', ACTOR, {})).rejects.toThrow(
        NotFoundException,
      );
      expect(mockPrismaService.audit_logs.create).not.toHaveBeenCalled();
    });
  });

  describe('completeSanction', () => {
    const executorId = 'executor-1';
    // A sanction bound to a hearing and an incident, as the create gate requires.
    // FR-007 / FR-012: it carries the approved outcome the execution policy
    // re-checks (a permitted type, a named approver who is not the executor and
    // no fine).
    const completable = {
      id: 's-1',
      tenant_id: 'tenant-1',
      incident_id: 'incident-1',
      hearing_id: 'hearing-1',
      student_id: 'student-1',
      sanction_type: 'suspension',
      approved_by: 'approver-1',
      approval_reference: 'approval-7',
      fine_amount: null,
      start_date: new Date('2026-11-12T00:00:00Z'),
      end_date: null,
      duration_days: 3,
      conditions: null,
    };

    beforeEach(() => {
      // FR-012: the executor holds a clear conflict check and did not decide the
      // finding (the default fixture for every completion test below).
      mockPrismaService.conduct_conflict_checks.findFirst.mockResolvedValue({
        conflict_declared: false,
      });
      mockPrismaService.conduct_hearing_allegation_decisions.findFirst.mockResolvedValue(
        null,
      );
      // FR-012: the finding is final and substantiated, with no appeal filed.
      mockPrismaService.disciplinary_hearings.findFirst.mockResolvedValue({
        is_final: true,
        decision: 'substantiated',
      });
      mockPrismaService.conduct_appeals.findMany.mockResolvedValue([]);
      mockPrismaService.conduct_appeal_decisions.findMany.mockResolvedValue([]);
      // FR-007 / FR-017: the policy in force (competent jurisdiction) still
      // permits the type; the case school resolves through the incident's
      // learner; no receipts and no safeguarding escalation are recorded.
      mockPrismaService.conduct_policy_versions.findFirst.mockResolvedValue({
        jurisdiction: 'KE',
        allowed_outcome_types: ['suspension'],
      });
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue({
        id: 'incident-1',
        student_id: 'student-1',
      });
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 'student-1',
        organization_id: 'org-1',
      });
      mockPrismaService.conduct_hearing_receipts.findMany.mockResolvedValue([]);
      mockPrismaService.conduct_allegations.findFirst.mockResolvedValue(null);
    });

    // Captures a rejected service call so the refusal class and code can be asserted.
    async function captureRefusal(promise: Promise<unknown>): Promise<unknown> {
      try {
        await promise;
      } catch (error) {
        return error;
      }
      throw new Error('expected the completion to be refused');
    }

    it('should mark sanction as completed with end_date via a status-scoped CAS', async () => {
      mockPrismaService.disciplinary_sanctions.findFirst
        .mockResolvedValueOnce(completable)
        .mockResolvedValueOnce({ id: 's-1', status: 'completed' });
      mockPrismaService.disciplinary_sanctions.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.completeSanction(
        's-1',
        actorAs(executorId),
        'Student reformed',
      );

      expect(result.status).toBe('completed');
      // R46 compare-and-set: updateMany scoped to a NON-terminal status so an
      // already-completed sanction can't be re-stamped.
      expect(
        mockPrismaService.disciplinary_sanctions.updateMany,
      ).toHaveBeenCalledWith({
        where: {
          id: 's-1',
          tenant_id: 'tenant-1',
          status: { not: 'completed' },
        },
        data: {
          status: 'completed',
          end_date: expect.any(Date),
          notes: 'Student reformed',
        },
      });
    });

    it('should throw NotFoundException when sanction not found', async () => {
      mockPrismaService.disciplinary_sanctions.findFirst.mockResolvedValue(
        null,
      );

      await expect(
        service.completeSanction('bad-id', actorAs(executorId)),
      ).rejects.toThrow(NotFoundException);
    });

    // R46 (locking): a concurrent completer already flipped the row to the
    // terminal `completed` status, so the CAS updateMany matches 0 rows and the
    // second completer must get a 409 instead of clobbering the terminal record.
    it('should throw ConflictException when the sanction is already completed', async () => {
      mockPrismaService.disciplinary_sanctions.findFirst.mockResolvedValue(
        completable,
      );
      mockPrismaService.disciplinary_sanctions.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(
        service.completeSanction('s-1', actorAs(executorId)),
      ).rejects.toThrow(ConflictException);
    });

    it('should work without notes', async () => {
      mockPrismaService.disciplinary_sanctions.findFirst
        .mockResolvedValueOnce(completable)
        .mockResolvedValueOnce({ id: 's-1', status: 'completed' });
      mockPrismaService.disciplinary_sanctions.updateMany.mockResolvedValue({
        count: 1,
      });

      await service.completeSanction('s-1', actorAs(executorId));

      expect(
        mockPrismaService.disciplinary_sanctions.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ notes: undefined }),
        }),
      );
    });

    it('FR-012 / US-60.5: completion is execution and checks the executor on the case, tenant and role', async () => {
      mockPrismaService.disciplinary_sanctions.findFirst
        .mockResolvedValueOnce(completable)
        .mockResolvedValueOnce({ id: 's-1', status: 'completed' });
      mockPrismaService.disciplinary_sanctions.updateMany.mockResolvedValue({
        count: 1,
      });

      await service.completeSanction('s-1', actorAs(executorId));

      expect(
        mockPrismaService.conduct_conflict_checks.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            behavior_incident_id: 'incident-1',
            person_user_id: executorId,
            role: 'executor',
          },
        }),
      );
      expect(
        mockPrismaService.disciplinary_sanctions.updateMany,
      ).toHaveBeenCalledTimes(1);
    });

    it('FR-012 / US-60.5: refuses completion with 422 CONFLICT_UNDECLARED and no effect when no conflict check exists', async () => {
      mockPrismaService.disciplinary_sanctions.findFirst.mockResolvedValueOnce(
        completable,
      );
      mockPrismaService.conduct_conflict_checks.findFirst.mockResolvedValueOnce(
        null,
      );

      const error = await captureRefusal(
        service.completeSanction('s-1', actorAs(executorId)),
      );

      expect(error).toBeInstanceOf(UnprocessableEntityException);
      expect(
        (error as UnprocessableEntityException).getResponse(),
      ).toMatchObject({ code: 'CONFLICT_UNDECLARED' });
      expect(
        mockPrismaService.disciplinary_sanctions.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('FR-012 / US-60.5: refuses completion with 403 CONFLICTED and no effect when the executor declared a conflict', async () => {
      mockPrismaService.disciplinary_sanctions.findFirst.mockResolvedValueOnce(
        completable,
      );
      mockPrismaService.conduct_conflict_checks.findFirst.mockResolvedValueOnce(
        {
          conflict_declared: true,
        },
      );

      const error = await captureRefusal(
        service.completeSanction('s-1', actorAs(executorId)),
      );

      expect(error).toBeInstanceOf(ForbiddenException);
      expect((error as ForbiddenException).getResponse()).toMatchObject({
        code: 'CONFLICTED',
      });
      expect(
        mockPrismaService.disciplinary_sanctions.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('FR-012 / US-60.5: the decision maker of a finding cannot complete its sanction', async () => {
      mockPrismaService.disciplinary_sanctions.findFirst.mockResolvedValueOnce(
        completable,
      );
      mockPrismaService.conduct_hearing_allegation_decisions.findFirst.mockResolvedValueOnce(
        { id: 'decision-1' },
      );

      const error = await captureRefusal(
        service.completeSanction('s-1', actorAs(executorId)),
      );

      expect(error).toBeInstanceOf(UnprocessableEntityException);
      expect(
        (error as UnprocessableEntityException).getResponse(),
      ).toMatchObject({ code: 'SEPARATION_VIOLATION' });
      expect(
        mockPrismaService.disciplinary_sanctions.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('FR-012: refuses completion with 422 FINDING_OVERTURNED and no effect when an appeal overturned the finding after the sanction was created', async () => {
      mockPrismaService.disciplinary_sanctions.findFirst.mockResolvedValueOnce(
        completable,
      );
      mockPrismaService.conduct_appeals.findMany.mockResolvedValue([
        { id: 'appeal-1' },
      ]);
      mockPrismaService.conduct_appeal_decisions.findMany.mockResolvedValue([
        { outcome: 'overturned' },
      ]);

      const error = await captureRefusal(
        service.completeSanction('s-1', actorAs(executorId)),
      );

      expect(error).toBeInstanceOf(UnprocessableEntityException);
      expect(
        (error as UnprocessableEntityException).getResponse(),
      ).toMatchObject({ code: 'FINDING_OVERTURNED' });
      expect(
        mockPrismaService.disciplinary_sanctions.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('FR-012: refuses completion with 422 STAY_ACTIVE and no effect while a filed appeal is undecided', async () => {
      mockPrismaService.disciplinary_sanctions.findFirst.mockResolvedValueOnce(
        completable,
      );
      mockPrismaService.conduct_appeals.findMany.mockResolvedValue([
        { id: 'appeal-1' },
      ]);
      mockPrismaService.conduct_appeal_decisions.findMany.mockResolvedValue([]);

      const error = await captureRefusal(
        service.completeSanction('s-1', actorAs(executorId)),
      );

      expect(error).toBeInstanceOf(UnprocessableEntityException);
      expect(
        (error as UnprocessableEntityException).getResponse(),
      ).toMatchObject({ code: 'STAY_ACTIVE' });
      expect(
        mockPrismaService.disciplinary_sanctions.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('FR-012: refuses completion with 422 FINDING_NOT_VALID and no effect when the hearing is no longer a final substantiated finding', async () => {
      mockPrismaService.disciplinary_sanctions.findFirst.mockResolvedValueOnce(
        completable,
      );
      mockPrismaService.disciplinary_hearings.findFirst.mockResolvedValue({
        is_final: true,
        decision: 'dismissed',
      });

      const error = await captureRefusal(
        service.completeSanction('s-1', actorAs(executorId)),
      );

      expect(error).toBeInstanceOf(UnprocessableEntityException);
      expect(
        (error as UnprocessableEntityException).getResponse(),
      ).toMatchObject({ code: 'FINDING_NOT_VALID' });
      expect(
        mockPrismaService.disciplinary_sanctions.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('FR-012 / US-60.5: a sanction without a hearing is refused before any check or write', async () => {
      mockPrismaService.disciplinary_sanctions.findFirst.mockResolvedValueOnce({
        ...completable,
        hearing_id: null,
      });

      const error = await captureRefusal(
        service.completeSanction('s-1', actorAs(executorId)),
      );

      expect(error).toBeInstanceOf(UnprocessableEntityException);
      expect(
        (error as UnprocessableEntityException).getResponse(),
      ).toMatchObject({ code: 'FINDING_NOT_VALID' });
      expect(
        mockPrismaService.disciplinary_sanctions.updateMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('createAction', () => {
    const dto = {
      incident_id: 'incident-1',
      action_type: 'detention',
      action_date: '2026-11-12',
    };

    it('should create a discipline action (audited) when the incident is in the caller leaf', async () => {
      // R6-31 + FR-020: the parent incident is confirmed in scope before the write.
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue({
        id: 'incident-1',
      });
      mockPrismaService.discipline_actions.create.mockResolvedValue({
        id: 'da-1',
      });

      const result = await service.createAction(ACTOR, dto);

      expect(result.id).toBe('da-1');
      expect(
        mockPrismaService.behavior_incidents.findFirst,
      ).toHaveBeenCalledWith({
        where: { id: 'incident-1', ...leafOf('tenant-1') },
        select: { id: true },
      });
      expect(mockPrismaService.discipline_actions.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          incident_id: 'incident-1',
          assigned_by: 'actor-1',
        }),
      });
      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledTimes(1);
    });

    // R6-31 regression: an incident_id belonging to another tenant/school (or a
    // soft-deleted incident) must be rejected before the action is created.
    it('should reject a foreign/soft-deleted incident_id and never create the action', async () => {
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue(null);

      await expect(
        service.createAction(ACTOR, {
          ...dto,
          incident_id: 'foreign-incident',
        }),
      ).rejects.toThrow(NotFoundException);

      expect(
        mockPrismaService.discipline_actions.create,
      ).not.toHaveBeenCalled();
    });
  });

  describe('updateAction', () => {
    it('should update the in-scope action and return the re-read row', async () => {
      mockPrismaService.discipline_actions.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.discipline_actions.findFirst.mockResolvedValue({
        id: 'da-1',
        notes: 'Updated',
      });

      const result = await service.updateAction('da-1', ACTOR, {
        notes: 'Updated',
      });

      expect(result!.notes).toBe('Updated');
      expect(
        mockPrismaService.discipline_actions.updateMany,
      ).toHaveBeenCalledWith({
        where: {
          id: 'da-1',
          tenant_id: 'tenant-1',
          behavior_incidents: leafOf('tenant-1'),
        },
        data: expect.objectContaining({ notes: 'Updated' }),
      });
    });

    it('should throw NotFoundException when the action is missing or out of scope', async () => {
      mockPrismaService.discipline_actions.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(service.updateAction('bad-id', ACTOR, {})).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('completeAction', () => {
    it('should mark action as completed', async () => {
      mockPrismaService.discipline_actions.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.discipline_actions.findFirst.mockResolvedValue({
        id: 'da-1',
        completed: true,
      });

      const result = await service.completeAction('da-1', ACTOR, 'Done');

      expect(result!.completed).toBe(true);
      expect(
        mockPrismaService.discipline_actions.updateMany,
      ).toHaveBeenCalledWith({
        where: {
          id: 'da-1',
          tenant_id: 'tenant-1',
          behavior_incidents: leafOf('tenant-1'),
        },
        data: {
          completed: true,
          completion_date: expect.any(Date),
          notes: 'Done',
        },
      });
      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledTimes(1);
    });

    it('should throw NotFoundException when the action is missing or out of scope', async () => {
      mockPrismaService.discipline_actions.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(service.completeAction('bad-id', ACTOR)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // =========================================================================
  // scheduleHearing
  // =========================================================================
  describe('scheduleHearing', () => {
    it('should create a pending disciplinary hearing (audited)', async () => {
      const dto = {
        incident_id: 'i-1',
        hearing_date: '2026-11-20',
        panel_members: ['Principal'],
      };
      // R8-10/R8-11 + FR-020: scheduleHearing FK-validates the incident_id
      // against the caller tenant and school leaf before the create.
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue({
        id: 'i-1',
      });
      mockPrismaService.disciplinary_hearings.create.mockResolvedValue({
        id: 'h-1',
      });

      const result = await service.scheduleHearing(ACTOR, dto);

      expect(result.id).toBe('h-1');
      expect(
        mockPrismaService.disciplinary_hearings.create,
      ).toHaveBeenCalledWith({
        data: {
          tenant_id: 'tenant-1',
          incident_id: 'i-1',
          hearing_date: new Date('2026-11-20'),
          hearing_time: undefined,
          venue: undefined,
          panel_members: ['Principal'],
          presided_by: undefined,
          // FR-003: the server schedules `pending`; no client decision.
          decision: 'pending',
        },
      });
      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledTimes(1);
    });
  });

  // =========================================================================
  // findHearings
  // =========================================================================
  describe('findHearings', () => {
    beforeEach(() => {
      mockPrismaService.disciplinary_hearings.findMany.mockResolvedValue([]);
    });

    it('should return hearings for a tenant', async () => {
      await service.findHearings(ACTOR);

      expect(
        mockPrismaService.disciplinary_hearings.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          // R6-04 + FR-020: hearings whose parent incident was soft-deleted or
          // is outside the caller leaf are dropped.
          where: {
            tenant_id: 'tenant-1',
            behavior_incidents: leafOf('tenant-1'),
          },
        }),
      );
    });

    it('returns authoritative pages and keeps hearing 101 reachable', async () => {
      mockPrismaService.disciplinary_hearings.count.mockResolvedValue(101);
      mockPrismaService.disciplinary_hearings.findMany
        .mockResolvedValueOnce(
          Array.from({ length: 100 }, (_, index) => ({
            id: `hearing-${index + 1}`,
          })),
        )
        .mockResolvedValueOnce([{ id: 'hearing-101' }]);

      const first = await service.findHearings(ACTOR, {
        page: 1,
        limit: 100,
      });
      const second = await service.findHearings(ACTOR, {
        page: 2,
        limit: 100,
      });

      expect(first.meta).toEqual({
        total: 101,
        page: 1,
        limit: 100,
        hasMore: true,
      });
      expect(second.data[0].id).toBe('hearing-101');
      expect(
        mockPrismaService.disciplinary_hearings.findMany,
      ).toHaveBeenLastCalledWith(
        expect.objectContaining({
          orderBy: [{ hearing_date: 'asc' }, { id: 'asc' }],
          skip: 100,
          take: 100,
        }),
      );
    });

    it('should filter by incidentId', async () => {
      await service.findHearings(ACTOR, { incidentId: 'i-1' });

      expect(
        mockPrismaService.disciplinary_hearings.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ incident_id: 'i-1' }),
        }),
      );
    });

    it('should filter upcoming hearings', async () => {
      await service.findHearings(ACTOR, { upcoming: true });

      expect(
        mockPrismaService.disciplinary_hearings.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            hearing_date: { gte: expect.any(Date) },
            decision: 'pending',
          }),
        }),
      );
    });
  });

  // =========================================================================
  // updateHearing
  // =========================================================================
  describe('updateHearing', () => {
    it('should update the logistics of an in-scope, not-final hearing (audited)', async () => {
      mockPrismaService.disciplinary_hearings.findFirst
        .mockResolvedValueOnce({ id: 'h-1', is_final: false })
        .mockResolvedValueOnce({ id: 'h-1', venue: 'Hall B' });
      mockPrismaService.disciplinary_hearings.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.updateHearing('h-1', ACTOR, {
        venue: 'Hall B',
      });

      expect(result!.venue).toBe('Hall B');
      expect(
        mockPrismaService.disciplinary_hearings.findFirst,
      ).toHaveBeenNthCalledWith(1, {
        where: {
          id: 'h-1',
          tenant_id: 'tenant-1',
          behavior_incidents: leafOf('tenant-1'),
        },
        select: { id: true, is_final: true },
      });
      const call =
        mockPrismaService.disciplinary_hearings.updateMany.mock.calls[0][0];
      expect(call.where).toEqual({
        id: 'h-1',
        tenant_id: 'tenant-1',
        is_final: { not: true },
      });
      // FR-003: an ordinary edit carries no decision.
      expect(call.data).not.toHaveProperty('decision');
      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledTimes(1);
    });

    it('should throw NotFoundException when the hearing is missing or out of scope', async () => {
      mockPrismaService.disciplinary_hearings.findFirst.mockResolvedValue(null);

      await expect(service.updateHearing('bad', ACTOR, {})).rejects.toThrow(
        'Hearing not found',
      );
    });

    it('US-60.4 / FR-006 refuses any edit of a finalized hearing (409)', async () => {
      mockPrismaService.disciplinary_hearings.findFirst.mockResolvedValue({
        id: 'h-1',
        is_final: true,
      });

      await expect(
        service.updateHearing('h-1', ACTOR, { venue: 'Hall B' }),
      ).rejects.toThrow(ConflictException);
      expect(
        mockPrismaService.disciplinary_hearings.updateMany,
      ).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // recordHearingOutcome
  // =========================================================================
  describe('recordHearingOutcome', () => {
    // FR-006: finalization requires receipts binding notice and participation.
    beforeEach(() => {
      mockPrismaService.conduct_hearing_receipts.findMany.mockResolvedValue([
        {
          receipt_kind: 'notice_delivered',
          party_role: null,
          accessible: true,
          delivered_on: new Date('2026-11-12T00:00:00Z'),
        },
        {
          receipt_kind: 'participant_present',
          party_role: 'learner',
          accessible: false,
          delivered_on: null,
        },
        {
          receipt_kind: 'participant_present',
          party_role: 'advocate',
          accessible: false,
          delivered_on: null,
        },
      ]);
      // FR-017: the case school resolves through the incident's learner, a
      // competent policy is in force and no safeguarding escalation exists.
      mockPrismaService.behavior_incidents.findFirst.mockResolvedValue({
        student_id: 'student-1',
      });
      mockPrismaService.students.findFirst.mockResolvedValue({
        organization_id: 'org-1',
      });
      mockPrismaService.conduct_policy_versions.findFirst.mockResolvedValue({
        jurisdiction: 'KE',
      });
    });

    // FR-020: the hearing is first reached through the caller's school leaf.
    const SCOPED = { id: 'h-1', is_final: false };

    it('should record outcome via an is_final compare-and-set (R71)', async () => {
      mockPrismaService.disciplinary_hearings.findFirst
        .mockResolvedValueOnce(SCOPED) // FR-020 scoped existence
        .mockResolvedValueOnce({ id: 'h-1', hearing_date: HEARING_DATE }) // pre-read
        .mockResolvedValueOnce({
          id: 'h-1',
          decision: 'guilty',
          decision_rationale: 'Evidence clear',
          is_final: true,
        });
      mockPrismaService.disciplinary_hearings.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.recordHearingOutcome('h-1', ACTOR, {
        decision: 'guilty',
        notes: 'Evidence clear',
      });

      expect(result?.decision).toBe('guilty');
      // Atomic CAS: only a not-yet-final hearing is updated, and it becomes final.
      expect(
        mockPrismaService.disciplinary_hearings.updateMany,
      ).toHaveBeenCalledWith({
        where: { id: 'h-1', tenant_id: 'tenant-1', is_final: { not: true } },
        data: expect.objectContaining({
          decision: 'guilty',
          decision_rationale: 'Evidence clear',
          is_final: true,
        }),
      });
      expect(
        mockPrismaService.disciplinary_hearings.update,
      ).not.toHaveBeenCalled();
    });

    it('R71: 409s when the outcome has already been finalized (CAS miss)', async () => {
      mockPrismaService.disciplinary_hearings.findFirst
        .mockResolvedValueOnce(SCOPED)
        .mockResolvedValueOnce({ id: 'h-1', hearing_date: HEARING_DATE });
      mockPrismaService.disciplinary_hearings.updateMany.mockResolvedValue({
        count: 0,
      });
      await expect(
        service.recordHearingOutcome('h-1', ACTOR, {
          decision: 'warning',
          notes: 'override',
        }),
      ).rejects.toThrow(/already been finalized/i);
    });

    it('R71: folds sanctionRecommended into the rationale (no structured column)', async () => {
      mockPrismaService.disciplinary_hearings.findFirst
        .mockResolvedValueOnce(SCOPED)
        .mockResolvedValueOnce({ id: 'h-1', hearing_date: HEARING_DATE })
        .mockResolvedValueOnce({ id: 'h-1', hearing_date: HEARING_DATE });
      mockPrismaService.disciplinary_hearings.updateMany.mockResolvedValue({
        count: 1,
      });
      await service.recordHearingOutcome('h-1', ACTOR, {
        decision: 'guilty',
        notes: 'Clear evidence',
        sanctionRecommended: '3-day suspension',
      });
      const data =
        mockPrismaService.disciplinary_hearings.updateMany.mock.calls[0][0]
          .data;
      expect(data.decision_rationale).toContain('Clear evidence');
      expect(data.decision_rationale).toContain('3-day suspension');
    });

    it('should throw NotFoundException when hearing not found', async () => {
      mockPrismaService.disciplinary_hearings.findFirst.mockResolvedValue(null);

      await expect(
        service.recordHearingOutcome('bad', ACTOR, {
          decision: 'guilty',
          notes: 'x',
        }),
      ).rejects.toThrow('Hearing not found');
    });
  });

  // =========================================================================
  // createCounselingSession
  // =========================================================================
  describe('createCounselingSession', () => {
    it('should create a counseling session for an in-scope student (audited)', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's-1' });
      // counselor_id is the caller's staff row, never a client value.
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.counseling_sessions.create.mockResolvedValue({
        id: 'cs-1',
      });

      const result = await service.createCounselingSession(CALLER, {
        student_id: 's-1',
        reason: 'Follow-up',
        session_date: '2026-11-12',
        session_type: 'individual',
      });

      expect(result.id).toBe('cs-1');
      expect(mockPrismaService.counseling_sessions.create).toHaveBeenCalledWith(
        {
          data: expect.objectContaining({
            tenant_id: 'tenant-1',
            student_id: 's-1',
            counselor_id: 'staff-1',
          }),
        },
      );
      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledTimes(1);
    });
  });

  // =========================================================================
  // findCounselingSessions
  // =========================================================================
  describe('findCounselingSessions', () => {
    beforeEach(() => {
      mockPrismaService.counseling_sessions.findMany.mockResolvedValue([]);
      // The caller's own counselor staff row (the assignment predicate).
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    });

    it('should return the caller own counseling sessions in the capability schools of the tenant', async () => {
      await service.findCounselingSessions(CALLER);

      expect(
        mockPrismaService.counseling_sessions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            students: counselingStudentsOf('tenant-1'),
            counselor_id: 'staff-1',
          },
        }),
      );
    });

    it('should filter by studentId', async () => {
      await service.findCounselingSessions(CALLER, { studentId: 's-1' });

      expect(
        mockPrismaService.counseling_sessions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ student_id: 's-1' }),
        }),
      );
    });

    it('should filter by counselorId only when it is the caller own staff id', async () => {
      await service.findCounselingSessions(CALLER, { counselorId: 'staff-1' });

      expect(
        mockPrismaService.counseling_sessions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ counselor_id: 'staff-1' }),
        }),
      );
      await expect(
        service.findCounselingSessions(CALLER, { counselorId: 'c-1' }),
      ).rejects.toThrow('assigned to their own counselor');
      expect(
        mockPrismaService.counseling_sessions.findMany,
      ).toHaveBeenCalledTimes(1);
    });

    it('should filter by session type', async () => {
      await service.findCounselingSessions(CALLER, { type: 'group' });

      expect(
        mockPrismaService.counseling_sessions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ session_type: 'group' }),
        }),
      );
    });

    it('should filter by date range', async () => {
      const fromDate = new Date('2026-01-01');
      const toDate = new Date('2026-06-30');

      await service.findCounselingSessions(CALLER, { fromDate, toDate });

      expect(
        mockPrismaService.counseling_sessions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            session_date: { gte: fromDate, lte: toDate },
          }),
        }),
      );
    });

    it('should filter by toDate only (line 140 falsy arm)', async () => {
      const toDate = new Date('2026-06-30');

      await service.findCounselingSessions(CALLER, { toDate });

      expect(
        mockPrismaService.counseling_sessions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            session_date: { lte: toDate },
          }),
        }),
      );
    });
  });

  // =========================================================================
  // updateCounselingSession
  // =========================================================================
  describe('updateCounselingSession', () => {
    beforeEach(() => {
      // The caller's own counselor staff row (the assignment predicate).
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    });

    it('should update the in-scope session and return the re-read row', async () => {
      mockPrismaService.counseling_sessions.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.counseling_sessions.findFirst.mockResolvedValue({
        id: 'cs-1',
        notes: 'Updated',
      });

      const result = await service.updateCounselingSession('cs-1', CALLER, {
        notes: 'Updated',
      });

      expect(result!.notes).toBe('Updated');
      expect(
        mockPrismaService.counseling_sessions.updateMany,
      ).toHaveBeenCalledWith({
        where: {
          id: 'cs-1',
          tenant_id: 'tenant-1',
          students: counselingStudentsOf('tenant-1'),
          counselor_id: 'staff-1',
        },
        data: expect.objectContaining({ notes: 'Updated' }),
      });
    });

    it('should throw NotFoundException when the session is missing or out of scope', async () => {
      mockPrismaService.counseling_sessions.findFirst.mockResolvedValue({
        id: 'bad',
      });
      mockPrismaService.counseling_sessions.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(
        service.updateCounselingSession('bad', CALLER, {}),
      ).rejects.toThrow('Counseling session not found');
    });

    it('refuses a session not assigned to the caller before any write (404)', async () => {
      mockPrismaService.counseling_sessions.findFirst.mockResolvedValue(null);

      await expect(
        service.updateCounselingSession('other', CALLER, {}),
      ).rejects.toThrow('Counseling session other not found');
      expect(
        mockPrismaService.counseling_sessions.updateMany,
      ).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // getStudentBehaviorSummary
  // =========================================================================
  describe('getStudentBehaviorSummary', () => {
    it('should return a behavior summary for a student', async () => {
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([
        { id: 'i-1' },
        { id: 'i-2' },
      ]);
      // recentIncidents is capped at take:10; totalIncidents is the uncapped count.
      mockPrismaService.behavior_incidents.count.mockResolvedValue(15);
      mockPrismaService.disciplinary_sanctions.findMany.mockResolvedValue([
        { id: 's-1' },
      ]);
      mockPrismaService.counseling_sessions.count.mockResolvedValue(3);
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.behavior_incidents.groupBy
        .mockResolvedValueOnce([{ incident_type: 'Late', _count: 5 }])
        .mockResolvedValueOnce([{ severity: 'low', _count: 3 }]);

      const result = await service.getStudentBehaviorSummary('s-1', CALLER);

      expect(result.totalIncidents).toBe(15);
      expect(result.recentIncidents).toHaveLength(2);
      expect(result.activeSanctions).toHaveLength(1);
      expect(result.totalCounselingSessions).toBe(3);
      expect(result.incidentsByType).toHaveLength(1);
      expect(result.incidentsBySeverity).toHaveLength(1);
    });
  });

  // =========================================================================
  // getDisciplinaryStats — with date range
  // =========================================================================
  describe('getDisciplinaryStats — with date range', () => {
    it('should pass date filter when provided', async () => {
      const from = new Date('2026-01-01');
      const to = new Date('2026-03-31');
      mockPrismaService.behavior_incidents.count.mockResolvedValue(10);
      mockPrismaService.behavior_incidents.groupBy.mockResolvedValue([]);
      mockPrismaService.disciplinary_sanctions.count.mockResolvedValue(2);
      mockPrismaService.disciplinary_hearings.count.mockResolvedValue(1);
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);

      const result = await service.getDisciplinaryStats(ACTOR, {
        from,
        to,
      });

      expect(result.totalIncidents).toBe(10);
      expect(mockPrismaService.behavior_incidents.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            incident_date: { gte: from, lte: to },
          }),
        }),
      );
    });
  });

  // Date filters: absent dates add no date predicate; present dates become
  // gte/lte; the tenant predicate is always present (Prisma bypasses RLS).
  describe('date filter branches', () => {
    const incidentWhere = () =>
      mockPrismaService.behavior_incidents.findMany.mock.calls[0][0].where;
    const sessionWhere = () =>
      mockPrismaService.counseling_sessions.findMany.mock.calls[0][0].where;

    it('findAllIncidents without dates: tenant predicate, no incident_date', async () => {
      mockPrismaService.behavior_incidents.findMany.mockResolvedValueOnce([]);
      await service.findAllIncidents(actorAs('a1', 't1'), {});
      expect(incidentWhere()).toEqual(
        expect.objectContaining({ tenant_id: 't1' }),
      );
      expect(incidentWhere()).not.toHaveProperty('incident_date');
    });

    it('findAllIncidents applies fromDate as incident_date.gte only', async () => {
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);
      const fromDate = new Date('2026-01-01');
      await service.findAllIncidents(actorAs('a1', 'tn1'), { fromDate });
      expect(incidentWhere()).toEqual(
        expect.objectContaining({
          tenant_id: 'tn1',
          incident_date: { gte: fromDate },
        }),
      );
    });

    it('findCounselingSessions without dates: tenant predicate, no session_date', async () => {
      mockPrismaService.counseling_sessions.findMany.mockResolvedValueOnce([]);
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      await service.findCounselingSessions(callerOf(actorAs('a1', 't1')), {});
      expect(sessionWhere()).toEqual(
        expect.objectContaining({ tenant_id: 't1', counselor_id: 'staff-1' }),
      );
      expect(sessionWhere()).not.toHaveProperty('session_date');
    });

    it('findCounselingSessions applies fromDate and toDate as gte/lte', async () => {
      mockPrismaService.counseling_sessions.findMany.mockResolvedValue([]);
      const fromDate = new Date('2026-01-01');
      const toDate = new Date('2026-06-30');
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      await service.findCounselingSessions(callerOf(actorAs('a1', 'tn1')), {
        fromDate,
        toDate,
      });
      expect(sessionWhere()).toEqual(
        expect.objectContaining({
          tenant_id: 'tn1',
          session_date: { gte: fromDate, lte: toDate },
        }),
      );
    });
  });

  // Branch coverage: L36 arm=1 — fromDate falsy but toDate set in incident filters
  describe('findAllIncidents branch: toDate only, no fromDate', () => {
    it('should set only toDate on incident_date when fromDate is undefined', async () => {
      mockPrismaService.behavior_incidents.findMany.mockResolvedValue([]);
      const result = await service.findAllIncidents(actorAs('a1', 't1'), {
        toDate: new Date('2026-12-31'),
      });
      expect(result.data).toEqual([]);
    });
  });

  // Branch coverage: L294/295 arm=1 — fromDate only in counseling (no toDate)
  describe('findCounselingSessions branch: fromDate only (L295 arm=1)', () => {
    it('should set only fromDate on session_date when toDate is undefined', async () => {
      mockPrismaService.counseling_sessions.findMany.mockResolvedValue([]);
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      const result = await service.findCounselingSessions(
        callerOf(actorAs('a1', 't1')),
        {
          fromDate: new Date('2026-01-01'),
        },
      );
      expect(result).toEqual([]);
    });

    // L294 arm=1 — filters.fromDate triggers where.session_date.gte assignment
    it('should set fromDate on session_date when both fromDate and toDate present', async () => {
      mockPrismaService.counseling_sessions.findMany.mockResolvedValue([]);
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      const result = await service.findCounselingSessions(
        callerOf(actorAs('a1', 't1')),
        {
          fromDate: new Date('2026-01-01'),
          toDate: new Date('2026-06-30'),
        },
      );
      expect(result).toEqual([]);
      expect(
        mockPrismaService.counseling_sessions.findMany.mock.calls[0][0].where
          .session_date,
      ).toEqual({
        gte: new Date('2026-01-01'),
        lte: new Date('2026-06-30'),
      });
    });
  });

  // BRANCH: L294 arm=1 — filters?.fromDate is truthy → set gte
  describe('findCounselingSessions — fromDate filter', () => {
    it('should add gte filter when fromDate is provided', async () => {
      mockPrismaService.counseling_sessions.findMany.mockResolvedValue([]);
      const fromDate = new Date('2026-01-01');
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      await service.findCounselingSessions(callerOf(actorAs('a1', 't1')), {
        fromDate,
      });
      expect(
        mockPrismaService.counseling_sessions.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            session_date: expect.objectContaining({ gte: fromDate }),
          }),
        }),
      );
    });
  });
});

/**
 * Feature 60 D3 (server primitives) for US-60.3, US-60.5 and US-60.7. Each case
 * drives the real DisciplinaryService facade (over the real incidents and
 * hearings services, sanction create/complete helpers and conduct gates) and the
 * real conduct services against one in-memory Prisma fake whose policy table
 * applies the effective-window predicate it is queried with.
 */
const F60_TENANT = '00000000-0000-4000-8000-00000000602a';
const F60_OTHER_TENANT = '00000000-0000-4000-8000-00000000602f';
const F60_SCHOOL = '00000000-0000-4000-8000-00000000602b';
const F60_EXECUTOR = '00000000-0000-4000-8000-00000000602c';
const F60_APPROVER = '00000000-0000-4000-8000-00000000602d';

type F60Policy = Record<string, unknown> & {
  effective_from: Date;
  effective_until: Date | null;
};
const f60Policy = (over: Record<string, unknown> = {}): F60Policy => ({
  id: 'policy-1',
  organization_id: F60_SCHOOL,
  jurisdiction: 'KE',
  effective_from: new Date('2026-01-01T00:00:00Z'),
  effective_until: null,
  appeal_window_days: 14,
  proof_standard: 'balance_of_probabilities',
  aggregate_min_cell_size: 3,
  allowed_outcome_types: ['suspension', 'warning', 'counseling'],
  ...over,
});

function f60Inforce(rows: F60Policy[], where: any): F60Policy | null {
  const at: Date = where.effective_from.lte;
  return (
    rows
      .filter(
        (r) =>
          r.effective_from <= at &&
          (r.effective_until === null || r.effective_until > at),
      )
      .sort((a, b) => +b.effective_from - +a.effective_from)[0] ?? null
  );
}

function f60World(
  over: {
    policies?: F60Policy[];
    hearing?: Record<string, unknown> | null;
    appeals?: { id: string }[];
    appealDecisions?: { outcome: string }[];
    executorConflict?: { conflict_declared: boolean } | null;
    sanction?: Record<string, unknown> | null;
    receipts?: { receipt_kind: string; party_role: string | null }[];
    roles?: { role: string; organization_id: string | null }[];
  } = {},
) {
  const policies = over.policies ?? [f60Policy()];
  const p: Record<string, any> = {
    ...auditFactsFake(),
    user_roles: {
      findMany: jest.fn(
        async () =>
          over.roles ?? [{ role: 'admin', organization_id: F60_SCHOOL }],
      ),
    },
    tenants: { findUnique: jest.fn(async () => ({ timezone: 'UTC' })) },
    public_users: { findFirst: jest.fn(async () => ({ id: F60_EXECUTOR })) },
    profiles: { findFirst: jest.fn(async () => ({ id: F60_APPROVER })) },
    behavior_incidents: {
      findFirst: jest.fn(async () => ({
        id: 'inc-1',
        student_id: 'student-1',
        reported_by: 'reporter-1',
      })),
      updateMany: jest.fn(async () => ({ count: 0 })),
      update: jest.fn(),
      create: jest.fn(async (a: any) => ({ id: 'inc-2', ...a.data })),
    },
    students: {
      findFirst: jest.fn(async () => ({
        id: 'student-1',
        organization_id: F60_SCHOOL,
      })),
    },
    disciplinary_hearings: {
      findFirst: jest.fn(async () =>
        over.hearing === undefined
          ? {
              id: 'h1',
              incident_id: 'inc-1',
              is_final: true,
              decision: 'substantiated',
              presided_by: 'panel-chair',
              finalized_at: new Date('2026-11-01T00:00:00Z'),
            }
          : over.hearing,
      ),
      updateMany: jest.fn(async () => ({ count: 0 })),
      update: jest.fn(),
    },
    conduct_policy_versions: {
      findFirst: jest.fn(async (a: any) => f60Inforce(policies, a.where)),
      update: jest.fn(),
      create: jest.fn(),
    },
    conduct_appeals: {
      findMany: jest.fn(async () => over.appeals ?? []),
      findFirst: jest.fn(async () => null),
      create: jest.fn(async (a: any) => ({ id: 'ap1', ...a.data })),
    },
    conduct_appeal_decisions: {
      findMany: jest.fn(async () => over.appealDecisions ?? []),
    },
    conduct_conflict_checks: {
      findFirst: jest.fn(async () =>
        over.executorConflict === undefined
          ? { conflict_declared: false }
          : over.executorConflict,
      ),
    },
    conduct_hearing_allegation_decisions: {
      findFirst: jest.fn(async () => null),
      findMany: jest.fn(async () => []),
      create: jest.fn(async (a: any) => ({ id: 'dec-1', ...a.data })),
    },
    conduct_hearing_receipts: {
      findMany: jest.fn(async () =>
        (over.receipts ?? []).map((r) => ({
          ...r,
          accessible: true,
          delivered_on: null,
        })),
      ),
    },
    conduct_allegations: {
      findMany: jest.fn(async () => []),
      findFirst: jest.fn(async (a: any) =>
        a.where.id ? { id: a.where.id, organization_id: F60_SCHOOL } : null,
      ),
      create: jest.fn(async (a: any) => ({ id: 'allegation-1', ...a.data })),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    conduct_protective_measures: { findFirst: jest.fn(async () => null) },
    disciplinary_sanctions: {
      findFirst: jest.fn(async () =>
        over.sanction === undefined ? null : over.sanction,
      ),
      create: jest.fn(async (a: any) => ({ id: 'sanction-1', ...a.data })),
      updateMany: jest.fn(async () => ({ count: 1 })),
      update: jest.fn(),
    },
    fee_items: { create: jest.fn() },
    invoices: { create: jest.fn() },
    counseling_sessions: {
      findFirst: jest.fn(async () => ({ student_id: 'student-1' })),
    },
    conduct_purpose_grants: {
      findMany: jest.fn(async () => [
        {
          partition: 'outcome',
          principal_id: F60_EXECUTOR,
          tenant_id: F60_TENANT,
          organization_id: F60_SCHOOL,
          expires_at: null,
        },
      ]),
    },
    conduct_outcome_obligations: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(async (a: any) => ({
        id: 'obligation-1',
        sanction_id: a.data.sanction_id,
        obligation_kind: a.data.obligation_kind,
        linked_record_id: a.data.linked_record_id,
        approved_by: a.data.approved_by,
        request_digest: a.data.request_digest,
        created_at: new Date('2026-11-12T08:00:00Z'),
      })),
    },
    audit_logs: { create: jest.fn(async () => ({})) },
  };
  p.$transaction = jest.fn(async (fn: (c: unknown) => unknown) => fn(p));
  const prisma = p as unknown as PrismaService;
  const facade = new DisciplinaryService(
    new DisciplinaryIncidentsService(prisma),
    new DisciplinaryHearingsService(prisma),
    {} as never,
    {} as never,
  );
  return { p, prisma, facade };
}

const f60Actor = { tenantId: F60_TENANT, actorId: F60_EXECUTOR };
const f60Approval = { approvalReference: 'APR-7', approverId: F60_APPROVER };
const f60Sanction = (over: Record<string, unknown> = {}) =>
  ({
    incident_id: 'inc-1',
    student_id: 'student-1',
    hearing_id: 'h1',
    sanction_type: 'suspension',
    start_date: '2026-11-16',
    end_date: '2026-11-18',
    conditions: 'Return meeting with guardian.',
    ...over,
  }) as never;
const f60Stored = (over: Record<string, unknown> = {}) => ({
  id: 'sanction-1',
  tenant_id: F60_TENANT,
  incident_id: 'inc-1',
  student_id: 'student-1',
  hearing_id: 'h1',
  sanction_type: 'suspension',
  approved_by: F60_APPROVER,
  approval_reference: 'APR-7',
  start_date: new Date('2026-11-16T00:00:00Z'),
  end_date: new Date('2026-11-18T00:00:00Z'),
  duration_days: null,
  conditions: null,
  fine_amount: null,
  status: 'pending',
  ...over,
});
const f60Code = async (p: Promise<unknown>) => {
  const e = (await p.then(
    () => undefined,
    (x: unknown) => x,
  )) as { getResponse?: () => { code?: string; message?: string } } | undefined;
  return e?.getResponse?.().code;
};

describe('BP-BLUEPRINT-0736-001', () => {
  it('BP-BLUEPRINT-0736-AC-001: Distinct versioned records replace one mutable status', async () => {
    // Then each fact is independently stored and scoped: the schema keeps one
    // tenant-scoped record per fact instead of one case status.
    const facts = {
      protective_measure: Prisma.Conduct_protective_measuresScalarFieldEnum,
      investigation: Prisma.Conduct_investigationsScalarFieldEnum,
      allegation: Prisma.Conduct_allegationsScalarFieldEnum,
      evidence_custody: Prisma.Conduct_custody_eventsScalarFieldEnum,
      finding: Prisma.Conduct_hearing_allegation_decisionsScalarFieldEnum,
      sanction: Prisma.Disciplinary_sanctionsScalarFieldEnum,
      appeal: Prisma.Conduct_appealsScalarFieldEnum,
      appeal_decision: Prisma.Conduct_appeal_decisionsScalarFieldEnum,
      restoration: Prisma.Conduct_restorationsScalarFieldEnum,
    };
    for (const fields of Object.values(facts)) {
      expect(fields).toHaveProperty('tenant_id');
      expect(fields).toHaveProperty('id');
    }
    expect(Prisma.Conduct_allegationsScalarFieldEnum).toHaveProperty(
      'policy_version',
    );
    expect(
      Prisma.Conduct_hearing_allegation_decisionsScalarFieldEnum,
    ).toHaveProperty('policy_version_id');
    for (const own of [
      Prisma.Conduct_allegationsScalarFieldEnum,
      Prisma.Conduct_appeal_decisionsScalarFieldEnum,
    ]) {
      expect(own).not.toHaveProperty('finding');
      expect(own).not.toHaveProperty('sanction_type');
    }

    // And a contract that proposes one mutable case status is rejected: an
    // edit carrying status, finding or tenant never reaches the write.
    const w = f60World({
      roles: [{ role: 'admin', organization_id: F60_SCHOOL }],
    });
    await expect(
      w.facade.updateIncident('inc-1', f60Actor, {
        description: 'Corrected location of the break.',
        status: 'resolved',
        resolution_notes: 'guilty',
        finding: 'substantiated',
        tenant_id: F60_OTHER_TENANT,
      } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    const update = w.p.behavior_incidents.updateMany.mock.calls[0][0];
    for (const collapsed of [
      'status',
      'resolution_notes',
      'finding',
      'tenant_id',
    ]) {
      expect(update.data).not.toHaveProperty(collapsed);
    }
    // And the mutation cannot traverse tenants or leaves: it is predicated
    // on the caller tenant and the caller's school leaf only.
    expect(update.where).toMatchObject({
      id: 'inc-1',
      tenant_id: F60_TENANT,
      deleted_at: null,
      students: {
        tenant_id: F60_TENANT,
        organization_id: { in: [F60_SCHOOL] },
      },
    });
    expect(w.p.audit_logs.create).not.toHaveBeenCalled();

    // A sanction edit never moves its status and a hearing outcome in a leaf
    // the caller does not hold is the same 404 with nothing written.
    const s = f60World({ sanction: f60Stored() });
    s.p.disciplinary_sanctions.findFirst.mockResolvedValue(f60Stored());
    await s.facade
      .updateSanction('sanction-1', f60Actor, {
        notes: 'n',
        status: 'completed',
      } as never)
      .catch(() => undefined);
    for (const call of s.p.disciplinary_sanctions.updateMany.mock
      .calls as any[]) {
      expect(call[0].data).not.toHaveProperty('status');
      expect(call[0].where.tenant_id).toBe(F60_TENANT);
    }
    const foreign = f60World({ hearing: null });
    await expect(
      foreign.facade.recordHearingOutcome(
        'h1',
        { tenantId: F60_OTHER_TENANT, actorId: F60_EXECUTOR },
        { decision: 'substantiated', notes: 'x' },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      foreign.p.disciplinary_hearings.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ id: 'h1', tenant_id: F60_OTHER_TENANT });
    expect(foreign.p.disciplinary_hearings.updateMany).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0740-001', () => {
  it('BP-BLUEPRINT-0740-AC-001: Counseling and money obligations stay separate from the sanction', async () => {
    // When counseling is converted into punishment, it is refused even though
    // the policy lists it.
    const counseling = f60World();
    expect(
      await f60Code(
        counseling.facade.createSanction(
          f60Actor,
          f60Sanction({ sanction_type: 'counseling' }),
          f60Approval,
        ),
      ),
    ).toBe('OUTCOME_NOT_PERMITTED');
    expect(counseling.p.disciplinary_sanctions.create).not.toHaveBeenCalled();

    // When a floating-point fine is put on a sanction, the contract cannot
    // carry it onto the row, and a stored legacy fine is never executed.
    const fined = f60World();
    await fined.facade.createSanction(
      f60Actor,
      f60Sanction({ fine_amount: 12.5 }),
      f60Approval,
    );
    const row = fined.p.disciplinary_sanctions.create.mock.calls[0][0].data;
    expect(row).not.toHaveProperty('fine_amount');
    const legacy = f60World({ sanction: f60Stored({ fine_amount: 12.5 }) });
    expect(
      await f60Code(legacy.facade.completeSanction('sanction-1', f60Actor)),
    ).toBe('MONEY_ON_SANCTION');
    expect(legacy.p.disciplinary_sanctions.updateMany).not.toHaveBeenCalled();
    expect(legacy.p.fee_items.create).not.toHaveBeenCalled();
    expect(legacy.p.invoices.create).not.toHaveBeenCalled();

    // Then support and exact-money obligations remain distinct records with
    // their own authority: support is linked as its own row by a separate
    // approver, the financial kind has no path, and the sanction is untouched.
    const support = f60World();
    support.p.disciplinary_sanctions.findFirst.mockResolvedValue({
      id: 'sanction-1',
      incident_id: 'inc-1',
      student_id: 'student-1',
      approved_by: F60_APPROVER,
      students: { organization_id: F60_SCHOOL },
    });
    const obligations = new F60ConductOutcomeObligationService(support.prisma);
    const link = {
      intent_id: '99999999-9999-4999-8999-999999996001',
      obligation_kind: 'support',
      linked_record_id: 'counseling-1',
      reason: 'Support plan',
    } as never;
    await obligations.linkObligation(
      F60_TENANT,
      F60_EXECUTOR,
      'sanction-1',
      link,
      new Date('2026-11-12T08:00:00Z'),
    );
    expect(
      support.p.conduct_outcome_obligations.create.mock.calls[0][0].data,
    ).toMatchObject({
      sanction_id: 'sanction-1',
      obligation_kind: 'support',
      approved_by: F60_EXECUTOR,
    });
    expect(support.p.disciplinary_sanctions.update).not.toHaveBeenCalled();
    expect(support.p.disciplinary_sanctions.updateMany).not.toHaveBeenCalled();
    await expect(
      obligations.linkObligation(F60_TENANT, F60_EXECUTOR, 'sanction-1', {
        ...(link as object),
        obligation_kind: 'financial',
      } as never),
    ).rejects.toBeDefined();
    expect(support.p.conduct_outcome_obligations.create).toHaveBeenCalledTimes(
      1,
    );

    // And only the approved exact outcome, reason, local interval and
    // conditions exist, with approver and executor separate.
    expect(row).toMatchObject({
      tenant_id: F60_TENANT,
      sanction_type: 'suspension',
      approval_reference: 'APR-7',
      approved_by: F60_APPROVER,
      imposed_by: F60_EXECUTOR,
      start_date: new Date('2026-11-16'),
      end_date: new Date('2026-11-18'),
      conditions: 'Return meeting with guardian.',
    });
    expect(row).not.toHaveProperty('status');
    const self = f60World();
    expect(
      await f60Code(
        self.facade.createSanction(f60Actor, f60Sanction(), {
          approvalReference: 'APR-7',
          approverId: F60_EXECUTOR,
        }),
      ),
    ).toBe('SEPARATION_VIOLATION');

    // And stay and appeal are explicit: an undecided appeal stays execution.
    const stayed = f60World({
      sanction: f60Stored(),
      appeals: [{ id: 'ap1' }],
    });
    expect(
      await f60Code(stayed.facade.completeSanction('sanction-1', f60Actor)),
    ).toBe('STAY_ACTIVE');
    expect(stayed.p.disciplinary_sanctions.updateMany).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0743-OUTCOME-EXECUTE-001', () => {
  it('BP-BLUEPRINT-0743-OUTCOME-EXECUTE-AC-001: Execution applies only the approved outcome of a current valid finding', async () => {
    // Given a fair-process finding and valid execution authority: only the
    // exact approved outcome is executed.
    const valid = f60World({ sanction: f60Stored() });
    await valid.facade.completeSanction('sanction-1', f60Actor, 'Served.');
    expect(valid.p.disciplinary_sanctions.updateMany).toHaveBeenCalledTimes(1);
    expect(
      valid.p.disciplinary_sanctions.updateMany.mock.calls[0][0],
    ).toMatchObject({
      where: {
        id: 'sanction-1',
        tenant_id: F60_TENANT,
        status: { not: 'completed' },
      },
      data: { status: 'completed', notes: 'Served.' },
    });

    // And the other cases deny before any effect.
    const cases: [Parameters<typeof f60World>[0], string][] = [
      // missing permission: no current executor conflict check
      [
        { sanction: f60Stored(), executorConflict: null },
        'CONFLICT_UNDECLARED',
      ],
      // an active stay: a filed, undecided appeal
      [{ sanction: f60Stored(), appeals: [{ id: 'ap1' }] }, 'STAY_ACTIVE'],
      // an overturned finding
      [
        {
          sanction: f60Stored(),
          appeals: [{ id: 'ap1' }],
          appealDecisions: [{ outcome: 'overturned' }],
        },
        'FINDING_OVERTURNED',
      ],
      // a protected-rights conflict: a named advocate never recorded present
      [
        {
          sanction: f60Stored(),
          receipts: [
            { receipt_kind: 'absence_recorded', party_role: 'advocate' },
          ],
        },
        'RIGHTS_CONFLICT',
      ],
      // an outcome other than the approved type under the policy in force
      [
        { sanction: f60Stored({ sanction_type: 'expulsion' }) },
        'OUTCOME_NOT_PERMITTED',
      ],
    ];
    for (const [over, code] of cases) {
      const w = f60World(over);
      const failure = await w.facade
        .completeSanction('sanction-1', f60Actor)
        .catch((e: unknown) => e);
      const body = (failure as { getResponse: () => any }).getResponse();
      expect([body.code, body.error?.code, body.details?.gate]).toContain(code);
      expect(w.p.disciplinary_sanctions.updateMany).not.toHaveBeenCalled();
      expect(w.p.audit_logs.create).not.toHaveBeenCalled();
    }

    // And correction keeps factual and academic/financial history: nothing in
    // execution rewrites the finding, the allegation or a finance record.
    for (const w of [valid]) {
      expect(w.p.disciplinary_hearings.updateMany).not.toHaveBeenCalled();
      expect(w.p.disciplinary_hearings.update).not.toHaveBeenCalled();
      expect(w.p.conduct_allegations.update).not.toHaveBeenCalled();
      expect(w.p.fee_items.create).not.toHaveBeenCalled();
    }

    // And no sanction policy is invented: without a policy in force the
    // execution is refused rather than defaulted.
    const noPolicy = f60World({ sanction: f60Stored(), policies: [] });
    expect(
      await f60Code(noPolicy.facade.completeSanction('sanction-1', f60Actor)),
    ).toBe('OUTCOME_NOT_PERMITTED');
    expect(noPolicy.p.disciplinary_sanctions.updateMany).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0744-001', () => {
  it('BP-BLUEPRINT-0744-AC-001: Expired or incomplete conduct policy refuses only the dependent decision', async () => {
    // Given a conduct policy past its effective approval.
    const expired = [
      f60Policy({ effective_until: new Date('2026-11-01T00:00:00Z') }),
    ];
    // When an outcome decision relies on it: denied, naming the missing rule.
    const outcome = f60World({ policies: expired });
    const failure = await outcome.facade
      .createSanction(f60Actor, f60Sanction(), f60Approval)
      .catch((e: unknown) => e);
    const body = (failure as { getResponse: () => any }).getResponse();
    expect(body.code).toBe('POLICY_MISSING');
    expect(JSON.stringify(body)).toContain('allowedOutcomeTypes');
    // And no example or automatic sanction is applied.
    expect(outcome.p.disciplinary_sanctions.create).not.toHaveBeenCalled();
    expect(outcome.p.conduct_policy_versions.create).not.toHaveBeenCalled();

    // And another policy missing the proof standard refuses the finding, and
    // one missing the appeal window refuses the appeal, each by name.
    const noProof = f60World({
      policies: [f60Policy({ proof_standard: null })],
      hearing: { id: 'h1', incident_id: 'inc-1', is_final: false },
    });
    const decisions = new F60ConductAllegationDecisionService(
      noProof.prisma,
      new F60ConductPolicyVersionService(noProof.prisma),
    );
    expect(
      await f60Code(
        decisions.record(F60_TENANT, F60_EXECUTOR, 'h1', {
          intent_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa6001',
          allegation_id: 'a1',
          decision: 'substantiated',
          reasons: 'Reasoned.',
          proof_standard_met: true,
        } as never),
      ),
    ).toBe('POLICY_MISSING');
    expect(
      noProof.p.conduct_hearing_allegation_decisions.create,
    ).not.toHaveBeenCalled();
    const noWindow = f60World({
      policies: [f60Policy({ appeal_window_days: null })],
    });
    const appeals = new F60ConductAppealService(
      noWindow.prisma,
      new F60ConductPolicyVersionService(noWindow.prisma),
    );
    expect(
      await f60Code(
        appeals.file(
          F60_TENANT,
          F60_EXECUTOR,
          'h1',
          {
            intent_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb6001',
            channel_available: true,
          } as never,
          new Date('2026-11-05T00:00:00Z'),
        ),
      ),
    ).toBe('POLICY_MISSING');
    expect(noWindow.p.conduct_appeals.create).not.toHaveBeenCalled();

    // Then only the dependent decision refuses: with the expired policy the
    // intake of a new allegation is untouched.
    const intakeWorld = f60World({ policies: expired });
    const intake = new F60ConductIntakeService(intakeWorld.prisma);
    await expect(
      intake.recordAllegation(F60_TENANT, F60_EXECUTOR, {
        intent_id: 'cccccccc-cccc-4ccc-8ccc-cccccccc6001',
        student_id: 'student-1',
        incident_type: 'fighting',
        severity: 'major',
        narrative: 'Reported push.',
        occurred_at: '2026-11-09T10:00:00Z',
        reported_at: '2026-11-09T11:00:00Z',
        school_time_zone: 'Africa/Nairobi',
        vocabulary_version: 'vocab-1',
        policy_version: 'conduct-policy-7',
        reporter_contact_permitted: true,
        immediate_danger: false,
      } as never),
    ).resolves.toMatchObject({ learner_status: 'allegation' });

    // And the outcome is allowed once the exact applicable version is
    // supplied (a current, complete version for the school).
    const current = f60World({
      policies: [
        ...expired,
        f60Policy({
          id: 'policy-2',
          effective_from: new Date('2026-11-02T00:00:00Z'),
        }),
      ],
    });
    await expect(
      current.facade.createSanction(f60Actor, f60Sanction(), f60Approval),
    ).resolves.toMatchObject({ id: 'sanction-1' });
    expect(
      current.p.conduct_policy_versions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: F60_TENANT,
      organization_id: F60_SCHOOL,
      OR: [
        { effective_until: null },
        { effective_until: { gt: expect.any(Date) } },
      ],
    });
  });
});
