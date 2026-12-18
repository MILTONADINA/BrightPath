import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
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
import { ConductAllegationDecisionService as F60ConductAllegationDecisionService } from './conduct/conduct-allegation-decision.service';
import { ConductAppealDecisionService as F60ConductAppealDecisionService } from './conduct/conduct-appeal-decision.service';
import { ConductAppealService as F60ConductAppealService } from './conduct/conduct-appeal.service';
import { ConductPolicyVersionService as F60ConductPolicyVersionService } from './conduct/conduct-policy-version.service';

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

/**
 * Feature 60 D3 (server primitives) for US-60.4 and US-60.6. Each case runs the
 * real DisciplinaryHearingsService (finalization and sanction gates) and the
 * real conduct decision and appeal services against one in-memory Prisma fake.
 */
const F60_TENANT = '00000000-0000-4000-8000-00000000601a';
const F60_SCHOOL = '00000000-0000-4000-8000-00000000601b';
const F60_ACTOR = '00000000-0000-4000-8000-00000000601c';
const F60_NOW = new Date('2026-11-12T08:00:00Z');
const F60_HEARING_DAY = new Date('2026-11-12T00:00:00Z');

type F60Receipt = {
  receipt_kind: string;
  party_role: string | null;
  accessible: boolean;
  delivered_on: Date | null;
};
const f60Notice: F60Receipt = {
  receipt_kind: 'notice_delivered',
  party_role: null,
  accessible: true,
  delivered_on: new Date('2026-11-05T00:00:00Z'),
};
const f60Present = (party: string): F60Receipt => ({
  receipt_kind: 'participant_present',
  party_role: party,
  accessible: true,
  delivered_on: null,
});
const f60Absent: F60Receipt = {
  receipt_kind: 'absence_recorded',
  party_role: 'learner',
  accessible: true,
  delivered_on: null,
};
const f60Kind = (kind: string): F60Receipt => ({
  receipt_kind: kind,
  party_role: null,
  accessible: true,
  delivered_on: null,
});

function f60World(
  over: {
    receipts?: F60Receipt[];
    allegations?: { id: string }[];
    decided?: { allegation_id: string }[];
    hearing?: Record<string, unknown> | null;
    appeals?: { id: string }[];
    appealDecisions?: { outcome: string }[];
    conflict?: { conflict_declared: boolean } | null;
  } = {},
) {
  const policy = {
    id: 'policy-1',
    organization_id: F60_SCHOOL,
    jurisdiction: 'KE',
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_until: null,
    appeal_window_days: 14,
    proof_standard: 'balance_of_probabilities',
    aggregate_min_cell_size: 3,
    allowed_outcome_types: ['suspension', 'warning'],
  };
  const hearing =
    over.hearing === undefined
      ? {
          id: 'h1',
          incident_id: 'inc-1',
          hearing_date: F60_HEARING_DAY,
          is_final: false,
          decision: 'pending',
          presided_by: 'panel-chair',
          finalized_at: null,
        }
      : over.hearing;
  const p: Record<string, any> = {
    ...auditFactsFake(),
    user_roles: {
      findMany: jest.fn(async () => [
        { role: 'admin', organization_id: F60_SCHOOL },
      ]),
    },
    public_users: { findFirst: jest.fn(async () => ({ id: F60_ACTOR })) },
    profiles: { findFirst: jest.fn(async () => ({ id: 'approver-1' })) },
    behavior_incidents: {
      findFirst: jest.fn(async () => ({
        id: 'inc-1',
        student_id: 'student-1',
        reported_by: 'reporter-1',
      })),
    },
    students: {
      findFirst: jest.fn(async () => ({
        id: 'student-1',
        organization_id: F60_SCHOOL,
      })),
    },
    disciplinary_hearings: {
      findFirst: jest.fn(async () => hearing),
      updateMany: jest.fn(async () => ({ count: 1 })),
      update: jest.fn(),
      delete: jest.fn(),
    },
    conduct_hearing_receipts: {
      findMany: jest.fn(async () => over.receipts ?? []),
    },
    conduct_allegations: {
      findMany: jest.fn(async () => over.allegations ?? []),
      // The decision service reads the allegation by id; the rights gate reads
      // an emergency-escalated allegation, of which there is none here.
      findFirst: jest.fn(async (a: any) =>
        a.where.id ? { id: a.where.id, organization_id: F60_SCHOOL } : null,
      ),
    },
    conduct_hearing_allegation_decisions: {
      findMany: jest.fn(async () => over.decided ?? []),
      findFirst: jest.fn(async () => null),
      create: jest.fn(async (a: any) => ({ id: 'dec-1', ...a.data })),
    },
    conduct_protective_measures: { findFirst: jest.fn(async () => null) },
    conduct_policy_versions: { findFirst: jest.fn(async () => policy) },
    conduct_conflict_checks: {
      findFirst: jest.fn(async () =>
        over.conflict === undefined
          ? { conflict_declared: false }
          : over.conflict,
      ),
    },
    conduct_appeals: {
      findMany: jest.fn(async () => over.appeals ?? []),
      findFirst: jest.fn(async () => null),
      create: jest.fn(async (a: any) => ({ id: 'ap1', ...a.data })),
    },
    conduct_appeal_decisions: {
      findMany: jest.fn(async () => over.appealDecisions ?? []),
      findFirst: jest.fn(async () => null),
      create: jest.fn(async (a: any) => ({ id: 'apd-1', ...a.data })),
    },
    disciplinary_sanctions: {
      create: jest.fn(async (a: any) => ({ id: 'sanction-1', ...a.data })),
    },
    audit_logs: { create: jest.fn(async () => ({})) },
  };
  p.$transaction = jest.fn(async (fn: (c: unknown) => unknown) => fn(p));
  const prisma = p as unknown as PrismaService;
  return {
    p,
    hearings: new DisciplinaryHearingsService(prisma),
    decisions: new F60ConductAllegationDecisionService(
      prisma,
      new F60ConductPolicyVersionService(prisma),
    ),
    appeals: new F60ConductAppealService(
      prisma,
      new F60ConductPolicyVersionService(prisma),
    ),
    appealDecisions: new F60ConductAppealDecisionService(prisma),
  };
}

const f60Actor = { tenantId: F60_TENANT, actorId: F60_ACTOR };
const f60Code = async (p: Promise<unknown>) => {
  const e = (await p.then(
    () => undefined,
    (x: unknown) => x,
  )) as { getResponse?: () => { code?: string } } | undefined;
  return e?.getResponse?.().code;
};
const f60Outcome = { decision: 'substantiated', notes: 'Reasoned finding.' };
const f60Decision = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: '88888888-8888-4888-8888-888888886001',
    allegation_id: 'a1',
    decision: 'substantiated',
    reasons: 'Two consistent accounts and the footage agree.',
    proof_standard_met: true,
    dissent: 'One member would find a lesser breach.',
    ...over,
  }) as never;
const f60Sanction = {
  incident_id: 'inc-1',
  student_id: 'student-1',
  hearing_id: 'h1',
  sanction_type: 'suspension',
  start_date: '2026-11-16',
};
const f60Approval = { approvalReference: 'APR-1', approverId: 'approver-1' };
const f60Fair = [f60Notice, f60Present('learner'), f60Present('advocate')];

describe('BP-BLUEPRINT-0739-001', () => {
  it('BP-BLUEPRINT-0739-AC-001: A hearing cannot be finalized by inferring waiver', async () => {
    // Given an absent learner with no recorded absence, a missing
    // accommodation, or a conflicted panel: finalization is refused.
    for (const [receipts, code] of [
      [[f60Notice, f60Present('advocate')], 'NOTICE_MISSING'],
      [[f60Present('learner'), f60Present('advocate')], 'NOTICE_MISSING'],
      [
        [...f60Fair, f60Kind('accommodation_required')],
        'ACCOMMODATION_MISSING',
      ],
    ] as const) {
      const w = f60World({ receipts: [...receipts] });
      expect(
        await f60Code(
          w.hearings.recordHearingOutcome('h1', f60Actor, f60Outcome),
        ),
      ).toBe(code);
      expect(w.p.disciplinary_hearings.updateMany).not.toHaveBeenCalled();
      // The receipts are bound to this hearing under the tenant.
      expect(
        w.p.conduct_hearing_receipts.findMany.mock.calls[0][0].where,
      ).toEqual({ tenant_id: F60_TENANT, hearing_id: 'h1' });
    }

    // A conflicted panel member cannot record the reasoned finding.
    const conflicted = f60World({ conflict: { conflict_declared: true } });
    expect(
      await f60Code(
        conflicted.decisions.record(
          F60_TENANT,
          F60_ACTOR,
          'h1',
          f60Decision(),
          F60_NOW,
        ),
      ),
    ).toBe('CONFLICT_DECLARED');
    expect(
      conflicted.p.conduct_hearing_allegation_decisions.create,
    ).not.toHaveBeenCalled();

    // Without a reasoned finding per allegation the hearing stays open.
    const undecided = f60World({
      receipts: f60Fair,
      allegations: [{ id: 'a1' }],
      decided: [],
    });
    expect(
      await f60Code(
        undecided.hearings.recordHearingOutcome('h1', f60Actor, f60Outcome),
      ),
    ).toBe('REASONS_MISSING');
    expect(undecided.p.disciplinary_hearings.updateMany).not.toHaveBeenCalled();

    // Then an impartial current decision maker applies the proof standard per
    // allegation with reason and dissent.
    const fair = f60World({
      receipts: [
        ...f60Fair,
        f60Kind('accommodation_required'),
        f60Kind('accommodation_provided'),
      ],
      allegations: [{ id: 'a1' }],
      decided: [{ allegation_id: 'a1' }],
    });
    await fair.decisions.record(
      F60_TENANT,
      F60_ACTOR,
      'h1',
      f60Decision(),
      F60_NOW,
    );
    expect(
      fair.p.conduct_hearing_allegation_decisions.create.mock.calls[0][0].data,
    ).toMatchObject({
      allegation_id: 'a1',
      policy_version_id: 'policy-1',
      reasons: 'Two consistent accounts and the footage agree.',
      dissent: 'One member would find a lesser breach.',
      decided_by: F60_ACTOR,
    });
    await fair.hearings.recordHearingOutcome('h1', f60Actor, f60Outcome);
    expect(
      fair.p.disciplinary_hearings.updateMany.mock.calls[0][0],
    ).toMatchObject({
      where: { id: 'h1', tenant_id: F60_TENANT, is_final: { not: true } },
      data: { decision: 'substantiated', is_final: true },
    });

    // And absence is not inferred as waiver: only a recorded absence after
    // accessible notice lets the hearing proceed.
    const recordedAbsence = f60World({
      receipts: [f60Notice, f60Absent, f60Present('advocate')],
    });
    await expect(
      recordedAbsence.hearings.recordHearingOutcome('h1', f60Actor, f60Outcome),
    ).resolves.toBeDefined();
    expect(
      recordedAbsence.p.disciplinary_hearings.updateMany,
    ).toHaveBeenCalledTimes(1);
  });
});

describe('BP-BLUEPRINT-0743-001', () => {
  it('BP-BLUEPRINT-0743-AC-001: A finding is refused without notice or an advocate', async () => {
    // Given accessible notice has not been given.
    for (const notice of [
      null,
      { ...f60Notice, accessible: false },
      { ...f60Notice, delivered_on: new Date('2026-11-13T00:00:00Z') },
    ]) {
      const w = f60World({
        receipts: [
          ...(notice ? [notice] : []),
          f60Present('learner'),
          f60Present('advocate'),
        ],
      });
      expect(
        await f60Code(
          w.hearings.recordHearingOutcome('h1', f60Actor, f60Outcome),
        ),
      ).toBe('NOTICE_MISSING');
      expect(w.p.disciplinary_hearings.updateMany).not.toHaveBeenCalled();
    }

    // Or the authorized advocate is unavailable.
    const noAdvocate = f60World({
      receipts: [f60Notice, f60Present('learner')],
    });
    expect(
      await f60Code(
        noAdvocate.hearings.recordHearingOutcome('h1', f60Actor, f60Outcome),
      ),
    ).toBe('ADVOCATE_UNAVAILABLE');
    expect(
      noAdvocate.p.disciplinary_hearings.updateMany,
    ).not.toHaveBeenCalled();

    // Then the finding proceeds once the fair-process condition is evidenced.
    const evidenced = f60World({ receipts: f60Fair });
    await expect(
      evidenced.hearings.recordHearingOutcome('h1', f60Actor, f60Outcome),
    ).resolves.toBeDefined();
    expect(evidenced.p.disciplinary_hearings.updateMany).toHaveBeenCalledTimes(
      1,
    );
  });
});

describe('BP-BLUEPRINT-0743-FINDING-001', () => {
  it('BP-BLUEPRINT-0743-FINDING-AC-001: A fully evidenced fair process yields a reasoned decision', async () => {
    // Given a fixture with notice, advocate, an impartial current decision
    // maker and evidence: it gets a reasoned decision.
    const evidenced = f60World({
      receipts: f60Fair,
      allegations: [{ id: 'a1' }],
      decided: [{ allegation_id: 'a1' }],
    });
    await expect(
      evidenced.decisions.record(
        F60_TENANT,
        F60_ACTOR,
        'h1',
        f60Decision(),
        F60_NOW,
      ),
    ).resolves.toEqual({ id: 'dec-1', replayed: false });
    await evidenced.hearings.recordHearingOutcome('h1', f60Actor, f60Outcome);
    expect(
      evidenced.p.disciplinary_hearings.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      decision: 'substantiated',
      decision_rationale: 'Reasoned finding.',
      is_final: true,
    });

    // And the other fixtures cannot yield guilt.
    for (const [opts, dto, code] of [
      [{ conflict: { conflict_declared: true } }, {}, 'CONFLICT_DECLARED'],
      [{ conflict: null }, {}, 'CONFLICT_UNDECLARED'],
      [{}, { proof_standard_met: false }, 'PROOF_NOT_MET'],
      [{}, { reasons: '  ' }, 'REASONS_MISSING'],
    ] as const) {
      const w = f60World(opts as never);
      expect(
        await f60Code(
          w.decisions.record(
            F60_TENANT,
            F60_ACTOR,
            'h1',
            f60Decision(dto),
            F60_NOW,
          ),
        ),
      ).toBe(code);
      expect(
        w.p.conduct_hearing_allegation_decisions.create,
      ).not.toHaveBeenCalled();
    }
    const unfair = f60World({ receipts: [f60Present('learner')] });
    expect(
      await f60Code(
        unfair.hearings.recordHearingOutcome('h1', f60Actor, f60Outcome),
      ),
    ).toBe('NOTICE_MISSING');
    expect(unfair.p.disciplinary_hearings.updateMany).not.toHaveBeenCalled();

    // When an allegation is dismissed it is recorded with reasons, not guilt.
    const dismissing = f60World();
    await dismissing.decisions.record(
      F60_TENANT,
      F60_ACTOR,
      'h1',
      f60Decision({
        decision: 'dismissed',
        proof_standard_met: false,
        reasons: 'Withdrawn.',
      }),
      F60_NOW,
    );
    expect(
      dismissing.p.conduct_hearing_allegation_decisions.create.mock.calls[0][0]
        .data,
    ).toMatchObject({ decision: 'dismissed', reasons: 'Withdrawn.' });
    // And dismissal cannot silently sanction.
    const dismissed = f60World({
      hearing: { id: 'h1', is_final: true, decision: 'dismissed' },
    });
    expect(
      await f60Code(
        dismissed.hearings.createSanction(f60Actor, f60Sanction, f60Approval),
      ),
    ).toBe('FINDING_NOT_VALID');
    expect(dismissed.p.disciplinary_sanctions.create).not.toHaveBeenCalled();
    expect(dismissed.p.disciplinary_hearings.updateMany).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0743-APPEAL-001', () => {
  it('BP-BLUEPRINT-0743-APPEAL-AC-001: An overturned finding corrects projections without changing protected history', async () => {
    const finalHearing = {
      id: 'h1',
      incident_id: 'inc-1',
      hearing_date: F60_HEARING_DAY,
      is_final: true,
      decision: 'substantiated',
      presided_by: 'panel-chair',
      finalized_at: new Date('2026-11-01T00:00:00Z'),
    };
    // Given a timely approved appeal; the channel is unavailable without an
    // approved exception, and an approved outage exception applies.
    const blocked = f60World({ hearing: finalHearing });
    expect(
      await f60Code(
        blocked.appeals.file(
          F60_TENANT,
          F60_ACTOR,
          'h1',
          { intent_id: 'ap-intent-1', channel_available: false } as never,
          new Date('2026-11-10T00:00:00Z'),
        ),
      ),
    ).toBe('CHANNEL_UNAVAILABLE');
    expect(blocked.p.conduct_appeals.create).not.toHaveBeenCalled();
    const outage = f60World({ hearing: finalHearing });
    await expect(
      outage.appeals.file(
        F60_TENANT,
        F60_ACTOR,
        'h1',
        {
          intent_id: 'ap-intent-1',
          channel_available: false,
          channel_exception_id: 'OUTAGE-1',
        } as never,
        new Date('2026-11-10T00:00:00Z'),
      ),
    ).resolves.toMatchObject({ replayed: false });
    expect(outage.p.conduct_appeals.create.mock.calls[0][0].data).toMatchObject(
      {
        tenant_id: F60_TENANT,
        organization_id: F60_SCHOOL,
        window_days_applied: 14,
      },
    );

    // The stale or conflicted reviewer is denied before any write.
    const appealRow = {
      id: 'ap1',
      organization_id: F60_SCHOOL,
      hearing_id: 'h1',
      behavior_incident_id: 'inc-1',
      appellant_user_id: 'learner-rep',
    };
    const overturn = {
      outcome: 'overturned',
      reasons: 'New alibi evidence.',
    } as never;
    for (const [conflict, stale] of [
      [{ conflict_declared: true }, false],
      [null, false],
      [{ conflict_declared: false }, true],
    ] as const) {
      const w = f60World({ hearing: finalHearing, conflict });
      w.p.conduct_appeals.findFirst.mockResolvedValue(appealRow);
      if (stale) w.p.public_users.findFirst.mockResolvedValue(null);
      expect(
        await f60Code(
          w.appealDecisions.decide(F60_TENANT, F60_ACTOR, 'ap1', overturn),
        ),
      ).toMatch(/REVIEWER_CONFLICT|CONFLICT_UNDECLARED/);
      expect(w.p.conduct_appeal_decisions.create).not.toHaveBeenCalled();
    }

    // When the appeal overturns the finding (current, unconflicted reviewer).
    const w = f60World({
      hearing: finalHearing,
      appeals: [{ id: 'ap1' }],
      appealDecisions: [{ outcome: 'overturned' }],
    });
    w.p.conduct_appeals.findFirst.mockResolvedValue(appealRow);
    await expect(
      w.appealDecisions.decide(F60_TENANT, F60_ACTOR, 'ap1', overturn),
    ).resolves.toMatchObject({ appeal_id: 'ap1', outcome: 'overturned' });
    expect(
      w.p.conduct_appeal_decisions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: F60_TENANT,
      reviewer_user_id: F60_ACTOR,
      reasons: 'New alibi evidence.',
    });

    // Then the learner projection reflects the corrected decision while the
    // original finding stays in the lawful history.
    w.p.conduct_appeal_decisions.findFirst.mockResolvedValue({
      id: 'apd-1',
      outcome: 'overturned',
      reasons: 'New alibi evidence.',
      reviewer_user_id: F60_ACTOR,
      decided_at: new Date('2026-11-20T00:00:00Z'),
    });
    await expect(
      w.appealDecisions.projection(F60_TENANT, F60_ACTOR, 'ap1'),
    ).resolves.toEqual({
      appeal_id: 'ap1',
      decided: true,
      findingStatus: 'overturned',
      correctedByAppealId: 'ap1',
      historyDecisionIds: ['h1', 'ap1'],
    });

    // And a separately authorized service outcome is refused on the
    // overturned finding, with the protected hearing history unchanged.
    expect(
      await f60Code(
        w.hearings.createSanction(f60Actor, f60Sanction, f60Approval),
      ),
    ).toBe('FINDING_OVERTURNED');
    expect(w.p.disciplinary_sanctions.create).not.toHaveBeenCalled();
    for (const write of ['updateMany', 'update', 'delete'] as const) {
      expect(w.p.disciplinary_hearings[write]).not.toHaveBeenCalled();
    }
  });
});

/**
 * FR-005 / FR-008 (BP-BLUEPRINT-0738-001) on the legacy hearing and sanction
 * lists: hearing witness statements and the parent incident's witness
 * identities are withheld unless the caller holds an exact current `witness`
 * purpose grant for the case's tenant and school leaf.
 */
describe('legacy hearing and sanction lists withhold the witness partition without its purpose grant', () => {
  const TENANT = 'tenant-w';
  const OTHER_TENANT = 'tenant-x';
  const PRINCIPAL = 'principal-w';
  const SCHOOL_A = 'school-a';
  const SCHOOL_B = 'school-b';
  const later = new Date(Date.now() + 86_400_000);
  const reader = { tenantId: TENANT, actorId: PRINCIPAL };

  type GrantRow = {
    tenant_id: string;
    organization_id: string;
    principal_id: string;
    partition: string;
    expires_at: Date | null;
  };

  const parentIncident = () => ({
    id: 'incident-w',
    student_id: 'student-w',
    witnesses: 'SENTINEL witness identity',
  });

  function world(grants: GrantRow[]) {
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: SCHOOL_A }]),
      },
      disciplinary_hearings: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'hearing-w',
            witness_statements: ['SENTINEL statement'],
            behavior_incidents: parentIncident(),
          },
        ]),
        count: jest.fn().mockResolvedValue(1),
        findFirst: jest.fn().mockResolvedValue({
          id: 'hearing-w',
          is_final: false,
          witness_statements: ['SENTINEL statement'],
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
      disciplinary_sanctions: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'sanction-w',
            student_id: 'student-w',
            behavior_incidents: parentIncident(),
          },
        ]),
        count: jest.fn().mockResolvedValue(1),
      },
      students: {
        findMany: jest.fn(
          async (args: {
            where: { tenant_id: string; id: { in: string[] } };
          }) =>
            args.where.tenant_id === TENANT &&
            args.where.id.in.includes('student-w')
              ? [{ id: 'student-w', organization_id: SCHOOL_A }]
              : [],
        ),
      },
      conduct_purpose_grants: {
        findMany: jest.fn(
          async (args: {
            where: { tenant_id: string; principal_id: string };
          }) =>
            grants.filter(
              (g) =>
                g.tenant_id === args.where.tenant_id &&
                g.principal_id === args.where.principal_id,
            ),
        ),
      },
    };
    return new DisciplinaryHearingsService(prisma as unknown as PrismaService);
  }

  const grant = (over: Partial<GrantRow> = {}): GrantRow => ({
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    principal_id: PRINCIPAL,
    partition: 'witness',
    expires_at: later,
    ...over,
  });

  async function lists(grants: GrantRow[]) {
    const service = world(grants);
    const hearing = (await service.findHearings(reader)).data[0];
    const sanction = (await service.findSanctions(reader)).data[0];
    return { hearing, sanction };
  }

  it('a reader without a witness purpose grant gets no witness_statements and no witnesses', async () => {
    const { hearing, sanction } = await lists([]);
    expect(hearing.witness_statements).toBeNull();
    expect(hearing.behavior_incidents.witnesses).toBeNull();
    expect(sanction.behavior_incidents.witnesses).toBeNull();
    expect(JSON.stringify({ hearing, sanction })).not.toContain('SENTINEL');
    expect(hearing.id).toBe('hearing-w');
  });

  it('a reader with a current witness grant for the case school sees the witness partition', async () => {
    const { hearing, sanction } = await lists([grant()]);
    expect(hearing.witness_statements).toEqual(['SENTINEL statement']);
    expect(hearing.behavior_incidents.witnesses).toBe(
      'SENTINEL witness identity',
    );
    expect(sanction.behavior_incidents.witnesses).toBe(
      'SENTINEL witness identity',
    );
  });

  it('a hearing edit response withholds witness statements even from a grant holder (fail closed)', async () => {
    const service = world([grant()]);
    const updated = await service.updateHearing('hearing-w', reader, {
      venue: 'Hall',
    });
    expect(updated).toMatchObject({
      id: 'hearing-w',
      witness_statements: null,
    });
  });

  it.each([
    [
      'another school (a grant held for another case)',
      { organization_id: SCHOOL_B },
    ],
    ['another tenant', { tenant_id: OTHER_TENANT }],
  ])('a witness grant for %s discloses nothing', async (_label, over) => {
    const { hearing, sanction } = await lists([grant(over)]);
    expect(hearing.witness_statements).toBeNull();
    expect(hearing.behavior_incidents.witnesses).toBeNull();
    expect(sanction.behavior_incidents.witnesses).toBeNull();
  });
});

describe('legacy hearing write responses never carry witness statements', () => {
  it('the recorded outcome response withholds the hearing witness statements', async () => {
    const fair = f60World({
      receipts: [
        ...f60Fair,
        f60Kind('accommodation_required'),
        f60Kind('accommodation_provided'),
      ],
      allegations: [{ id: 'a1' }],
      decided: [{ allegation_id: 'a1' }],
      hearing: {
        id: 'h1',
        incident_id: 'inc-1',
        hearing_date: F60_HEARING_DAY,
        is_final: false,
        decision: 'pending',
        presided_by: 'panel-chair',
        finalized_at: null,
        witness_statements: ['SENTINEL statement'],
      },
    });
    const recorded = await fair.hearings.recordHearingOutcome(
      'h1',
      f60Actor,
      f60Outcome,
    );
    expect(recorded).toMatchObject({ id: 'h1', witness_statements: null });
    expect(JSON.stringify(recorded)).not.toContain('SENTINEL');
  });
});
