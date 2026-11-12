import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DisciplinaryHearingsService } from './disciplinary-hearings.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateHearingDto,
  CreateSanctionDto,
  UpdateSanctionDto,
} from './dto/disciplinary.dto';

/**
 * FR-020 (feature 60): every hearing/sanction read and write takes the
 * server-derived actor and predicates tenant AND the school leaf (the parent
 * incident's student in the caller's schools). The caller here holds a
 * tenant-wide admin row, so the school part of the leaf is the tenant itself;
 * school-scoped callers are covered by FR-020.legacy-school-scope.spec.
 * FR-003: approver and executor are server-derived, and no client status moves
 * a sanction.
 */
const actorOf = (tenantId: string) => ({ tenantId, actorId: 'executor-1' });
const leafOf = (tenantId: string) => ({
  tenant_id: tenantId,
  deleted_at: null,
  students: { tenant_id: tenantId },
});
const APPROVAL = { approvalReference: 'approval-1', approverId: 'approver-1' };

type SanctionInput = Omit<
  CreateSanctionDto,
  'approval_reference' | 'approver_user_id'
>;
const sanctionDto = (over: Partial<SanctionInput> = {}): SanctionInput => ({
  incident_id: 'incident-1',
  student_id: 'student-1',
  sanction_type: 'suspension',
  start_date: '2026-03-02',
  ...over,
});
const hearingDto = (
  over: Partial<CreateHearingDto> = {},
): CreateHearingDto => ({
  incident_id: 'incident-1',
  hearing_date: '2026-03-02',
  panel_members: ['Principal'],
  ...over,
});

describe('DisciplinaryHearingsService', () => {
  let service: DisciplinaryHearingsService;

  const mockPrismaService = {
    user_roles: { findMany: jest.fn() },
    audit_logs: { create: jest.fn() },
    tenants: { findUnique: jest.fn() },
    profiles: { findFirst: jest.fn() },
    conduct_appeals: { findMany: jest.fn() },
    conduct_conflict_checks: { findFirst: jest.fn() },
    conduct_hearing_allegation_decisions: { findFirst: jest.fn() },
    conduct_appeal_decisions: { findMany: jest.fn() },
    conduct_hearing_receipts: { findMany: jest.fn() },
    conduct_allegations: { findFirst: jest.fn() },
    conduct_protective_measures: { findFirst: jest.fn() },
    // FR-007 / FR-015: the school's policy permits the suspension sanction type.
    conduct_policy_versions: { findFirst: jest.fn() },
    disciplinary_hearings: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    disciplinary_sanctions: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    behavior_incidents: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    public_users: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };
  const m = mockPrismaService;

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
    m.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    m.audit_logs.create.mockResolvedValue({});
    m.tenants.findUnique.mockResolvedValue({ timezone: 'UTC' });
    m.profiles.findFirst.mockResolvedValue(null);
    m.conduct_appeals.findMany.mockResolvedValue([]);
    m.conduct_conflict_checks.findFirst.mockResolvedValue({
      conflict_declared: false,
    });
    m.conduct_hearing_allegation_decisions.findFirst.mockResolvedValue(null);
    m.conduct_appeal_decisions.findMany.mockResolvedValue([]);
    m.conduct_hearing_receipts.findMany.mockResolvedValue([]);
    m.conduct_allegations.findFirst.mockResolvedValue(null);
    m.conduct_protective_measures.findFirst.mockResolvedValue(null);
    m.conduct_policy_versions.findFirst.mockResolvedValue({
      allowed_outcome_types: ['suspension'],
    });
    m.disciplinary_hearings.count.mockResolvedValue(0);
    m.disciplinary_sanctions.count.mockResolvedValue(0);
    m.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
      cb(mockPrismaService),
    );
  });

  afterEach(() => jest.resetAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // R8-10/R8-11 + FR-020: scheduleHearing/createSanction validate every
  // client-supplied FK against the caller's tenant AND school leaf BEFORE the
  // create, so no child row attaches to a foreign incident/student.
  describe('scheduleHearing (cross-tenant/school FK on create)', () => {
    it('rejects a hearing referencing an incident outside the caller leaf', async () => {
      m.behavior_incidents.findFirst.mockResolvedValue(null);

      await expect(
        service.scheduleHearing(
          actorOf('tenant-a'),
          hearingDto({ incident_id: 'incident-of-tenant-b' }),
        ),
      ).rejects.toThrow('Incident not found');

      expect(m.disciplinary_hearings.create).not.toHaveBeenCalled();
      // Tenant-scoped, live-only and school-leaf predicated.
      expect(m.behavior_incidents.findFirst).toHaveBeenCalledWith({
        where: { id: 'incident-of-tenant-b', ...leafOf('tenant-a') },
        select: { id: true },
      });
    });

    it('creates the pending hearing (with audit) once the incident is in scope', async () => {
      m.behavior_incidents.findFirst.mockResolvedValue({ id: 'incident-1' });
      m.disciplinary_hearings.create.mockResolvedValue({ id: 'hearing-1' });

      const result = await service.scheduleHearing(
        actorOf('tenant-a'),
        hearingDto(),
      );

      expect(result).toEqual({ id: 'hearing-1' });
      expect(m.disciplinary_hearings.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-a',
          incident_id: 'incident-1',
          decision: 'pending',
        }),
      });
      expect(m.audit_logs.create).toHaveBeenCalledTimes(1);
    });

    it('rejects a presider outside the hearing tenant', async () => {
      m.behavior_incidents.findFirst.mockResolvedValue({ id: 'incident-1' });
      m.public_users.findFirst.mockResolvedValue(null);

      await expect(
        service.scheduleHearing(
          actorOf('tenant-a'),
          hearingDto({ presided_by: 'user-of-tenant-b' }),
        ),
      ).rejects.toThrow('Presider not found');

      expect(m.public_users.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'user-of-tenant-b',
          tenant_id: 'tenant-a',
          deleted_at: null,
        },
        select: { id: true },
      });
      expect(m.disciplinary_hearings.create).not.toHaveBeenCalled();
    });

    it('creates a hearing for a live presider in the tenant', async () => {
      m.behavior_incidents.findFirst.mockResolvedValue({ id: 'incident-1' });
      m.public_users.findFirst.mockResolvedValue({ id: 'presider-1' });
      m.disciplinary_hearings.create.mockResolvedValue({ id: 'hearing-1' });

      await expect(
        service.scheduleHearing(
          actorOf('tenant-a'),
          hearingDto({ presided_by: 'presider-1' }),
        ),
      ).resolves.toEqual({ id: 'hearing-1' });
    });

    // R73: disciplinary_hearings.hearing_time is @db.Time(6). A bare "HH:mm"
    // must be converted to a full Date before the create or Prisma 500s.
    it('converts a bare HH:mm hearing_time to a Date for prisma', async () => {
      m.behavior_incidents.findFirst.mockResolvedValue({ id: 'incident-1' });
      m.disciplinary_hearings.create.mockResolvedValue({ id: 'hearing-1' });

      await service.scheduleHearing(
        actorOf('tenant-a'),
        hearingDto({ hearing_time: '10:00' }),
      );

      const arg = m.disciplinary_hearings.create.mock.calls[0][0];
      expect(arg.data.hearing_time).toBeInstanceOf(Date);
      expect(arg.data.hearing_time.toISOString()).toBe(
        '1970-01-01T10:00:00.000Z',
      );
    });

    it('leaves hearing_time undefined when not supplied', async () => {
      m.behavior_incidents.findFirst.mockResolvedValue({ id: 'incident-1' });
      m.disciplinary_hearings.create.mockResolvedValue({ id: 'hearing-1' });

      await service.scheduleHearing(actorOf('tenant-a'), hearingDto());

      const arg = m.disciplinary_hearings.create.mock.calls[0][0];
      expect(arg.data.hearing_time).toBeUndefined();
    });
  });

  describe('createSanction (cross-tenant/school FK on create)', () => {
    it('rejects a sanction referencing an incident outside the caller leaf', async () => {
      m.behavior_incidents.findFirst.mockResolvedValue(null);

      await expect(
        service.createSanction(
          actorOf('tenant-a'),
          sanctionDto({ incident_id: 'incident-of-tenant-b' }),
          APPROVAL,
        ),
      ).rejects.toThrow('Incident not found');

      expect(m.disciplinary_sanctions.create).not.toHaveBeenCalled();
    });

    it('rejects a sanction referencing a student outside the caller leaf', async () => {
      m.behavior_incidents.findFirst.mockResolvedValue({
        id: 'incident-1',
        student_id: 'student-of-tenant-b',
      });
      m.students.findFirst.mockResolvedValue(null);

      await expect(
        service.createSanction(
          actorOf('tenant-a'),
          sanctionDto({ student_id: 'student-of-tenant-b' }),
          APPROVAL,
        ),
      ).rejects.toThrow(/not found/);

      expect(m.disciplinary_sanctions.create).not.toHaveBeenCalled();
    });

    it('rejects a student who is not the incident student (no cross-learner binding)', async () => {
      m.behavior_incidents.findFirst.mockResolvedValue({
        id: 'incident-1',
        student_id: 'student-1',
      });
      m.students.findFirst.mockResolvedValue({ id: 'student-2' });

      await expect(
        service.createSanction(
          actorOf('tenant-a'),
          sanctionDto({ student_id: 'student-2' }),
          APPROVAL,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(m.disciplinary_sanctions.create).not.toHaveBeenCalled();
    });

    it('rejects a sanction referencing a hearing outside the incident', async () => {
      m.behavior_incidents.findFirst.mockResolvedValue({
        id: 'incident-1',
        student_id: 'student-1',
      });
      m.students.findFirst.mockResolvedValue({ id: 'student-1' });
      m.disciplinary_hearings.findFirst.mockResolvedValue(null);

      await expect(
        service.createSanction(
          actorOf('tenant-a'),
          sanctionDto({ hearing_id: 'hearing-of-tenant-b' }),
          APPROVAL,
        ),
      ).rejects.toThrow('Hearing not found');

      expect(m.disciplinary_hearings.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'hearing-of-tenant-b',
          tenant_id: 'tenant-a',
          incident_id: 'incident-1',
        },
        select: { id: true },
      });
      expect(m.disciplinary_sanctions.create).not.toHaveBeenCalled();
    });

    it('creates the sanction once all FKs are in scope and every gate passes', async () => {
      m.behavior_incidents.findFirst.mockResolvedValue({
        id: 'incident-1',
        student_id: 'student-1',
      });
      m.students.findFirst.mockResolvedValue({
        id: 'student-1',
        organization_id: 'org-1',
      });
      m.profiles.findFirst.mockResolvedValue({ id: 'approver-1' });
      // US-60.5 / FR-012: the finding must be final and substantiated, with no
      // appeal filed against it.
      m.disciplinary_hearings.findFirst.mockResolvedValue({
        id: 'hearing-1',
        is_final: true,
        decision: 'substantiated',
      });
      m.disciplinary_sanctions.create.mockResolvedValue({ id: 'sanction-1' });

      const result = await service.createSanction(
        actorOf('tenant-a'),
        sanctionDto({ hearing_id: 'hearing-1' }),
        APPROVAL,
      );

      expect(result).toEqual({ id: 'sanction-1' });
      expect(m.disciplinary_sanctions.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-a',
          incident_id: 'incident-1',
          student_id: 'student-1',
          hearing_id: 'hearing-1',
          approval_reference: 'approval-1',
          approved_by: 'approver-1',
          imposed_by: 'executor-1',
        }),
      });
      expect(m.audit_logs.create).toHaveBeenCalledTimes(1);
    });

    it('refuses a sanction with no hearing_id (fail closed, no finding)', async () => {
      m.behavior_incidents.findFirst.mockResolvedValue({
        id: 'incident-1',
        student_id: 'student-1',
      });
      m.students.findFirst.mockResolvedValue({ id: 'student-1' });

      await expect(
        service.createSanction(actorOf('tenant-a'), sanctionDto(), APPROVAL),
      ).rejects.toThrow(UnprocessableEntityException);

      expect(m.disciplinary_hearings.findFirst).not.toHaveBeenCalled();
      expect(m.disciplinary_sanctions.create).not.toHaveBeenCalled();
    });
  });

  describe('findHearings', () => {
    // R6-04 + FR-020: behavior_incidents is soft-deleted (deleted_at). Hearings
    // whose parent incident was soft-deleted or sits outside the caller's
    // schools are dropped at the top-level where.
    it('should drop hearings whose parent incident is soft-deleted or out of leaf', async () => {
      m.disciplinary_hearings.findMany.mockResolvedValue([]);

      await service.findHearings(actorOf('tenant-1'));

      const arg = m.disciplinary_hearings.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 'tenant-1',
        behavior_incidents: leafOf('tenant-1'),
      });
    });

    it('should keep the leaf predicate alongside the incident filter', async () => {
      m.disciplinary_hearings.findMany.mockResolvedValue([]);

      await service.findHearings(actorOf('tenant-2'), { incidentId: 'inc-9' });

      const arg = m.disciplinary_hearings.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 'tenant-2',
        behavior_incidents: leafOf('tenant-2'),
        incident_id: 'inc-9',
      });
    });

    it('should merge the studentId filter into the parent-incident relation', async () => {
      m.disciplinary_hearings.findMany.mockResolvedValue([]);

      await service.findHearings(actorOf('tenant-3'), { studentId: 'stu-7' });

      const arg = m.disciplinary_hearings.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 'tenant-3',
        // studentId must merge in without dropping the leaf predicate.
        behavior_incidents: { ...leafOf('tenant-3'), student_id: 'stu-7' },
      });
    });

    it('should map the advertised status filter onto decision', async () => {
      m.disciplinary_hearings.findMany.mockResolvedValue([]);

      await service.findHearings(actorOf('tenant-4'), { status: 'resolved' });

      const arg = m.disciplinary_hearings.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 'tenant-4',
        behavior_incidents: leafOf('tenant-4'),
        decision: 'resolved',
      });
    });
  });

  describe('findSanctions', () => {
    // R6-04 + FR-020: a soft-deleted or foreign-school parent incident must not
    // leak via a sanction's behavior_incidents include either.
    it('should drop sanctions whose student or parent incident is out of leaf', async () => {
      m.disciplinary_sanctions.findMany.mockResolvedValue([]);

      await service.findSanctions(actorOf('tenant-1'));

      const arg = m.disciplinary_sanctions.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 'tenant-1',
        students: { tenant_id: 'tenant-1' },
        behavior_incidents: leafOf('tenant-1'),
      });
      expect(arg.include.behavior_incidents).toBe(true);
    });
  });

  describe('updateSanction terminal-state guard', () => {
    // R46 + FR-003: `completed` is terminal (owned by completeSanction's CAS).
    // UpdateSanctionDto carries no `status`, and the update writes none, so a
    // PATCH can never reopen a completed sanction.
    it('never writes a status, even when a stray status key reaches the service', async () => {
      m.disciplinary_sanctions.updateMany.mockResolvedValue({ count: 1 });
      m.disciplinary_sanctions.findFirst.mockResolvedValue({ id: 's1' });
      const dto = Object.assign(new UpdateSanctionDto(), { status: 'active' });

      await service.updateSanction('s1', actorOf('tenant-1'), dto);

      const arg = m.disciplinary_sanctions.updateMany.mock.calls[0][0];
      expect(arg.data).not.toHaveProperty('status');
      expect(arg.where).toEqual({
        id: 's1',
        tenant_id: 'tenant-1',
        students: { tenant_id: 'tenant-1' },
        behavior_incidents: leafOf('tenant-1'),
      });
    });

    it('allows benign non-status edits (audited)', async () => {
      m.disciplinary_sanctions.updateMany.mockResolvedValue({ count: 1 });
      m.disciplinary_sanctions.findFirst.mockResolvedValue({ id: 's1' });

      await service.updateSanction('s1', actorOf('tenant-1'), {
        notes: 'appeal filed',
      });

      expect(m.disciplinary_sanctions.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({ id: 's1', tenant_id: 'tenant-1' }),
        data: expect.objectContaining({ notes: 'appeal filed' }),
      });
      expect(m.audit_logs.create).toHaveBeenCalledTimes(1);
    });

    it('404s (no audit) when the sanction is missing or out of scope', async () => {
      m.disciplinary_sanctions.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.updateSanction('s1', actorOf('tenant-1'), { notes: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(m.audit_logs.create).not.toHaveBeenCalled();
    });
  });
});
