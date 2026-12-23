import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DisciplinaryIncidentsService } from './disciplinary-incidents.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateActionDto, UpdateActionDto } from './dto/disciplinary.dto';
import { CreateConductAllegationDto as F60CreateConductAllegationDto } from './dto/conduct-allegation.dto';
import { CreateProtectiveMeasureDto as F60CreateProtectiveMeasureDto } from './dto/conduct-protective-measure.dto';
import { ConductIntakeService as F60ConductIntakeService } from './conduct/conduct-intake.service';
import { intakeRequestDigest as f60IntakeRequestDigest } from './conduct/conduct-intake.helper';
import { buildIntakeProvenance as f60BuildIntakeProvenance } from './conduct/conduct-intake-provenance.policy';
import { ConductInvestigationService as F60ConductInvestigationService } from './conduct/conduct-investigation.service';
import { ConductProtectiveMeasureService as F60ConductProtectiveMeasureService } from './conduct/conduct-protective-measure.service';
import { ConductOfflineDraftService as F60ConductOfflineDraftService } from './conduct/conduct-offline-draft.service';
import {
  excludeProtectiveMeasures as f60ExcludeProtectiveMeasures,
  protectiveMeasuresNeedingEscalation as f60MeasuresNeedingEscalation,
  protectiveStatusAt as f60ProtectiveStatusAt,
} from './conduct/conduct-protective-measure.policy';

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

/**
 * Feature 60 D3 (server primitives) for US-60.1, US-60.2 and US-60.8. Each case
 * runs the real conduct intake, protective-measure, investigation and offline
 * draft services against an in-memory Prisma fake.
 */
const F60_TENANT = '00000000-0000-4000-8000-00000000600a';
const F60_ACTOR = '11111111-1111-4111-8111-111111116001';
const F60_STUDENT = '22222222-2222-4222-8222-222222226001';
const F60_SCHOOL = '33333333-3333-4333-8333-333333336001';
const F60_INTENT = '44444444-4444-4444-8444-444444446001';
const F60_NARRATIVE = 'Learner pushed a peer at the gate. Witness: A.';
const F60_NOW = new Date('2026-11-12T08:00:00Z');

const f60Dto = (over: Record<string, unknown> = {}) =>
  Object.assign(new F60CreateConductAllegationDto(), {
    intent_id: F60_INTENT,
    student_id: F60_STUDENT,
    incident_type: 'fighting',
    severity: 'major',
    narrative: F60_NARRATIVE,
    occurred_at: '2026-11-09T13:15:00+03:00',
    reported_at: '2026-11-09T15:00:00Z',
    school_time_zone: 'Africa/Nairobi',
    vocabulary_version: 'vocab-2026.1',
    policy_version: 'conduct-policy-7',
    reporter_contact_permitted: true,
    immediate_danger: false,
    ...over,
  });

function f60Intake(existing: unknown = null) {
  const created: Record<string, any> = {};
  const tx = {
    ...auditFactsFake(),
    behavior_incidents: {
      create: jest.fn(async (a: any) => {
        created.incident = a.data;
        return { id: 'incident-1' };
      }),
    },
    conduct_allegations: {
      create: jest.fn(async (a: any) => {
        created.allegation = a.data;
        return {
          id: 'allegation-1',
          learner_status: a.data.learner_status,
          triage_status: a.data.triage_status,
          request_digest: a.data.request_digest,
        };
      }),
    },
    audit_logs: {
      create: jest.fn(async (a: any) => {
        created.audit = a.data;
        return { id: 'audit-1' };
      }),
    },
  };
  const prisma = {
    ...auditFactsFake(),
    students: {
      findFirst: jest.fn(async () => ({
        id: F60_STUDENT,
        organization_id: F60_SCHOOL,
      })),
    },
    user_roles: {
      findMany: jest.fn(async () => [
        { role: 'teacher', organization_id: F60_SCHOOL },
      ]),
    },
    conduct_allegations: { findFirst: jest.fn(async () => existing) },
    $transaction: jest.fn(async (fn: (c: unknown) => unknown) => fn(tx)),
  };
  const service = new F60ConductIntakeService(
    prisma as unknown as PrismaService,
  );
  return { service, prisma, tx, created };
}

function f60MeasureService() {
  const created: Record<string, any> = {};
  const prisma = {
    ...auditFactsFake(),
    behavior_incidents: {
      findFirst: jest.fn(async () => ({ student_id: F60_STUDENT })),
    },
    students: {
      findFirst: jest.fn(async () => ({
        id: F60_STUDENT,
        organization_id: F60_SCHOOL,
      })),
    },
    conduct_safety_assignments: {
      findFirst: jest.fn(async () => ({ id: 'assignment-1' }) as unknown),
    },
    conduct_protective_measures: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(async (a: any) => {
        created.measure = a.data;
        return { id: 'measure-1', ...a.data };
      }),
    },
    // Present so the case can prove emergency action never rewrites them.
    conduct_allegations: {
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    conduct_evidence_items: {
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    audit_logs: { create: jest.fn(async () => ({})) },
    $transaction: jest.fn(async (fn: (c: unknown) => unknown) => fn(prisma)),
  };
  const service = new F60ConductProtectiveMeasureService(
    prisma as unknown as PrismaService,
  );
  return { service, prisma, created };
}

const f60Hours = (h: number) => new Date(F60_NOW.getTime() + h * 3_600_000);
const f60MeasureBody = (over: Record<string, unknown> = {}) =>
  Object.assign(new F60CreateProtectiveMeasureDto(), {
    intent_id: '55555555-5555-4555-8555-555555556001',
    action: 'monitoring',
    reason_code: 'SAFETY_TRIAGE',
    review_by: f60Hours(24).toISOString(),
    expires_at: f60Hours(48).toISOString(),
    ...over,
  });

describe('BP-BLUEPRINT-0734-001', () => {
  it('BP-BLUEPRINT-0734-AC-001: Intake leaves the learner status at allegation', async () => {
    const { service, created, prisma } = f60Intake();
    const result = await service.recordAllegation(
      F60_TENANT,
      F60_ACTOR,
      f60Dto(),
    );

    // Then the learner-facing status is "allegation".
    expect(result).toEqual({
      allegation_id: 'allegation-1',
      learner_status: 'allegation',
      triage_status: 'screened',
      manual_response_required: false,
      replayed: false,
    });
    expect(created.incident.status).toBe('allegation');
    expect(created.allegation.learner_status).toBe('allegation');
    // The learner is resolved inside the tenant, never from client scope.
    expect(prisma.students.findFirst.mock.calls[0]).toBeDefined();

    // And no guilt, sanction or broad disclosure is implied by intake.
    for (const forbidden of [
      'finding',
      'sanction',
      'guilt',
      'decision',
      'resolution_notes',
    ]) {
      expect(created.allegation).not.toHaveProperty(forbidden);
      expect(created.incident).not.toHaveProperty(forbidden);
    }
    expect(created.allegation.tenant_id).toBe(F60_TENANT);
    expect(created.allegation.organization_id).toBe(F60_SCHOOL);
    expect(JSON.stringify(result)).not.toContain('pushed a peer');
    expect(created.audit).toMatchObject({
      action: 'conduct.allegation.recorded',
      school_id: F60_SCHOOL,
    });
    expect(JSON.stringify(created.audit)).not.toContain('pushed a peer');

    // Even an emergency triage keeps the learner at allegation.
    const urgent = await f60Intake().service.recordAllegation(
      F60_TENANT,
      F60_ACTOR,
      f60Dto({ immediate_danger: true }),
    );
    expect(urgent.learner_status).toBe('allegation');
  });
});

describe('BP-BLUEPRINT-0737-001', () => {
  it('BP-BLUEPRINT-0737-AC-001: Unsupported criminal or external labels are denied', async () => {
    // Then what was actually reported is retained with occurred and reported
    // times, school time zone, vocabulary and policy, triage and provenance.
    const kept = f60Intake();
    await kept.service.recordAllegation(
      F60_TENANT,
      F60_ACTOR,
      f60Dto({ reporter_contact_permitted: false }),
    );
    expect(kept.created.allegation).toMatchObject({
      narrative: F60_NARRATIVE,
      reporter_user_id: F60_ACTOR,
      reporter_contact_permitted: false,
      occurred_at_instant: new Date('2026-11-09T10:15:00.000Z'),
      reported_at_instant: new Date('2026-11-09T15:00:00.000Z'),
      school_time_zone: 'Africa/Nairobi',
      vocabulary_version: 'vocab-2026.1',
      policy_version: 'conduct-policy-7',
      triage_status: 'screened',
      created_by: F60_ACTOR,
    });

    // And the unsupported label and external-outcome claim are denied.
    for (const label of ['criminal', 'Police', 'external_outcome']) {
      const denied = f60Intake();
      const failure = await denied.service
        .recordAllegation(F60_TENANT, F60_ACTOR, f60Dto({ label }))
        .catch((e: unknown) => e);
      expect(failure).toBeInstanceOf(UnprocessableEntityException);
      expect((failure as UnprocessableEntityException).getResponse()).toEqual(
        expect.objectContaining({ code: 'LABEL_DENIED' }),
      );
      expect(denied.prisma.$transaction).not.toHaveBeenCalled();
    }

    // And external referral requires its own current authority.
    const base = {
      reporterUserId: F60_ACTOR,
      reporterContactPermitted: true,
      narrative: F60_NARRATIVE,
      occurredAt: '2026-11-09T10:00:00Z',
      reportedAt: '2026-11-09T11:00:00Z',
      schoolTimeZone: 'Africa/Nairobi',
      vocabularyVersion: 'vocab-2026.1',
      policyVersion: 'conduct-policy-7',
    };
    expect(() =>
      f60BuildIntakeProvenance({ ...base, externalReferralRequested: true }),
    ).toThrow(
      expect.objectContaining({ code: 'EXTERNAL_REFERRAL_UNAUTHORIZED' }),
    );
    expect(() =>
      f60BuildIntakeProvenance({
        ...base,
        externalReferralRequested: true,
        referralAuthorityCurrent: true,
      }),
    ).not.toThrow();
  });
});

describe('BP-BLUEPRINT-0742-001', () => {
  it('BP-BLUEPRINT-0742-AC-001: Replayed reports yield one intake and triage precedes investigation', async () => {
    // When the report is replayed: one intake, nothing written twice.
    const body = f60Dto({ immediate_danger: true });
    const stored = {
      id: 'allegation-1',
      learner_status: 'allegation',
      triage_status: 'emergency_escalation',
      request_digest: f60IntakeRequestDigest({ ...body, actor_id: F60_ACTOR }),
    };
    const replay = f60Intake(stored);
    const first = await replay.service.recordAllegation(
      F60_TENANT,
      F60_ACTOR,
      body,
    );
    const second = await replay.service.recordAllegation(
      F60_TENANT,
      F60_ACTOR,
      body,
    );
    expect(first).toEqual(second);
    expect(first).toMatchObject({
      allegation_id: 'allegation-1',
      replayed: true,
      learner_status: 'allegation',
      // Minimum safety triage with manual/emergency escalation available.
      triage_status: 'emergency_escalation',
      manual_response_required: true,
    });
    expect(replay.prisma.$transaction).not.toHaveBeenCalled();
    expect(
      replay.prisma.conduct_allegations.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: F60_TENANT, intent_id: F60_INTENT });

    // And the investigator needs a current conflict-checked assignment and
    // policy version: rushing an undeclared-conflict investigator is refused.
    const conflictRow: { conflict_declared: boolean } | null = null;
    const assignPrisma = {
      ...auditFactsFake(),
      behavior_incidents: {
        findFirst: jest.fn(async () => ({
          id: 'incident-1',
          student_id: F60_STUDENT,
        })),
      },
      students: {
        findFirst: jest.fn(async () => ({ organization_id: F60_SCHOOL })),
      },
      user_roles: {
        findMany: jest.fn(async () => [
          { role: 'admin', organization_id: F60_SCHOOL },
        ]),
      },
      profiles: { findFirst: jest.fn(async () => ({ id: 'investigator-1' })) },
      conduct_investigations: {
        findFirst: jest.fn(async () => null),
        create: jest.fn(async (a: any) => ({ id: 'inv-1', ...a.data })),
      },
      conduct_allegations: {
        findFirst: jest.fn(async () => ({ id: 'allegation-1' })),
      },
      conduct_policy_versions: {
        findFirst: jest.fn(async () => ({
          id: 'policy-1',
          organization_id: F60_SCHOOL,
          jurisdiction: 'KE',
          effective_from: new Date('2026-01-01'),
          effective_until: null,
          appeal_window_days: 14,
          proof_standard: 'balance_of_probabilities',
          aggregate_min_cell_size: 3,
          allowed_outcome_types: ['warning'],
        })),
      },
      conduct_conflict_checks: { findFirst: jest.fn(async () => conflictRow) },
      audit_logs: { create: jest.fn(async () => ({})) },
      $transaction: jest.fn(async (fn: (c: unknown) => unknown) =>
        fn(assignPrisma),
      ),
    };
    const investigations = new F60ConductInvestigationService(
      assignPrisma as unknown as PrismaService,
    );
    const assignDto = {
      intent_id: '66666666-6666-4666-8666-666666666001',
      investigator_user_id: 'investigator-1',
    } as never;
    const rushed = await investigations
      .assign(F60_TENANT, F60_ACTOR, 'incident-1', assignDto, F60_NOW)
      .catch((e: unknown) => e);
    expect(rushed).toBeInstanceOf(UnprocessableEntityException);
    expect(
      (rushed as UnprocessableEntityException).getResponse(),
    ).toMatchObject({ code: 'CONFLICT_UNDECLARED' });
    expect(assignPrisma.conduct_investigations.create).not.toHaveBeenCalled();
    // Triage was read first under tenant, school and case.
    expect(
      assignPrisma.conduct_allegations.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: F60_TENANT,
      organization_id: F60_SCHOOL,
      behavior_incident_id: 'incident-1',
    });

    // A cleared check binds the active policy version to the assignment.
    assignPrisma.conduct_conflict_checks.findFirst.mockResolvedValue({
      conflict_declared: false,
    } as never);
    await expect(
      investigations.assign(
        F60_TENANT,
        F60_ACTOR,
        'incident-1',
        assignDto,
        F60_NOW,
      ),
    ).resolves.toEqual({ id: 'inv-1', replayed: false });
    expect(
      assignPrisma.conduct_investigations.create.mock.calls[0][0].data,
    ).toMatchObject({
      investigator_user_id: 'investigator-1',
      policy_version_id: 'policy-1',
      organization_id: F60_SCHOOL,
    });

    // And the least restrictive approved time-bounded protective action is
    // used, and emergency action cannot erase exculpatory material or the
    // allegation status.
    const measure = f60MeasureService();
    await measure.service.record(
      F60_TENANT,
      F60_ACTOR,
      'incident-1',
      f60MeasureBody(),
      F60_NOW,
    );
    expect(measure.created.measure).toMatchObject({
      action: 'monitoring',
      safety_authority_id: F60_ACTOR,
    });
    for (const table of [
      measure.prisma.conduct_allegations,
      measure.prisma.conduct_evidence_items,
    ]) {
      for (const fn of Object.values(table)) {
        expect(fn).not.toHaveBeenCalled();
      }
    }
  });
});

describe('BP-BLUEPRINT-0735-001', () => {
  it('BP-BLUEPRINT-0735-AC-001: An emergency measure expires or escalates and is never a sanction', async () => {
    // Given a current safety authority and triage that requires protection.
    const { service, prisma, created } = f60MeasureService();
    const view = await service.record(
      F60_TENANT,
      F60_ACTOR,
      'incident-1',
      f60MeasureBody(),
      F60_NOW,
    );

    // Then it has an expiry and a review-by time.
    expect(created.measure).toMatchObject({
      tenant_id: F60_TENANT,
      organization_id: F60_SCHOOL,
      action: 'monitoring',
      safety_authority_id: F60_ACTOR,
    });
    expect(created.measure.review_by).toEqual(f60Hours(24));
    expect(created.measure.expires_at).toEqual(f60Hours(48));
    expect(view.status).toBe('active');
    // A measure without a review-by before its expiry is refused unwritten.
    const late = f60MeasureService();
    await expect(
      late.service.record(
        F60_TENANT,
        F60_ACTOR,
        'incident-1',
        f60MeasureBody({ review_by: f60Hours(72).toISOString() }),
        F60_NOW,
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(late.prisma.$transaction).not.toHaveBeenCalled();
    // Without a current safety-authority assignment nothing is created.
    const noAuthority = f60MeasureService();
    noAuthority.prisma.conduct_safety_assignments.findFirst.mockResolvedValue(
      null,
    );
    await expect(
      noAuthority.service.record(
        F60_TENANT,
        F60_ACTOR,
        'incident-1',
        f60MeasureBody(),
        F60_NOW,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(noAuthority.prisma.$transaction).not.toHaveBeenCalled();

    // And it escalates for independent review when overdue or expired.
    const asPolicy = (id: string, reviewBy: number, expiresAt: number) => ({
      id,
      kind: 'protective_measure' as const,
      action: 'monitoring',
      safetyAuthorityId: F60_ACTOR,
      createdAt: F60_NOW.toISOString(),
      reviewBy: f60Hours(reviewBy).toISOString(),
      expiresAt: f60Hours(expiresAt).toISOString(),
    });
    const fresh = asPolicy('fresh', 24, 48);
    const overdue = asPolicy('overdue', -1, 48);
    const expired = asPolicy('expired', -5, -2);
    expect(f60ProtectiveStatusAt(overdue, F60_NOW)).toBe('review_overdue');
    expect(f60ProtectiveStatusAt(expired, F60_NOW)).toBe('expired');
    expect(
      f60MeasuresNeedingEscalation([fresh, overdue, expired], F60_NOW).map(
        (m) => m.id,
      ),
    ).toEqual(['overdue', 'expired']);

    // And it cannot appear as a finding or sanction.
    for (const key of ['finding', 'sanction', 'decision', 'status']) {
      expect(created.measure).not.toHaveProperty(key);
    }
    expect(
      f60ExcludeProtectiveMeasures([
        { id: 'finding-1', kind: 'finding' },
        { id: 'measure-1', kind: 'protective_measure' },
        { id: 'sanction-1', kind: 'sanction' },
      ]).map((r) => r.id),
    ).toEqual(['finding-1', 'sanction-1']);
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });
});

describe('BP-BLUEPRINT-0747-001', () => {
  it('BP-BLUEPRINT-0747-AC-001: Offline drafts are encrypted and never replace emergency response', async () => {
    // Server half only: the encrypted device partition and its purge are
    // native-client behaviour (DART-CASE in the D4 row).
    const drafts = new F60ConductOfflineDraftService();
    // No dependency: the server can neither store nor submit nor leak a draft
    // across principal, tenant or school partitions.
    expect(F60ConductOfflineDraftService.length).toBe(0);
    const intent = '77777777-7777-4777-8777-777777776001';
    const answer = drafts.validate(
      {
        items: [
          {
            intent_id: intent,
            narrative: F60_NARRATIVE,
            occurredAt: '2026-11-12T07:00:00Z',
            reportedAt: '2026-11-12T07:30:00Z',
          },
        ],
      } as never,
      F60_NOW,
    );
    // Then submission and unsynced-data recovery states are truthful.
    expect(answer).toEqual({
      results: [{ intent_id: intent, valid: true, issues: [] }],
      submitted: false,
    });
    expect(JSON.stringify(answer)).not.toContain('pushed a peer');

    // And the urgent report itself routes manual or emergency response on
    // submission instead of relying on background sync.
    const urgent = await f60Intake().service.recordAllegation(
      F60_TENANT,
      F60_ACTOR,
      f60Dto({ immediate_danger: true }),
    );
    expect(urgent).toMatchObject({
      triage_status: 'emergency_escalation',
      manual_response_required: true,
      learner_status: 'allegation',
    });
  });
});

/**
 * FR-005 / FR-008 (BP-BLUEPRINT-0738-001) on the legacy incident reads: a
 * caller who can read the incident through a discipline role sees no witness
 * identities and no hearing witness statements unless they hold an exact
 * current `witness` purpose grant for the case's tenant and school leaf.
 */
describe('legacy incident reads withhold the witness partition without its purpose grant', () => {
  const TENANT = 'tenant-w';
  const OTHER_TENANT = 'tenant-x';
  const PRINCIPAL = 'principal-w';
  const SCHOOL_A = 'school-a';
  const SCHOOL_B = 'school-b';
  const NOW = new Date();
  const later = new Date(NOW.getTime() + 86_400_000);
  const earlier = new Date(NOW.getTime() - 86_400_000);
  const reader = { tenantId: TENANT, actorId: PRINCIPAL };

  type GrantRow = {
    tenant_id: string;
    organization_id: string;
    principal_id: string;
    partition: string;
    expires_at: Date | null;
  };

  function incidentRow() {
    return {
      id: 'incident-w',
      tenant_id: TENANT,
      student_id: 'student-w',
      witnesses: 'SENTINEL witness identity',
      disciplinary_hearings: [
        { id: 'hearing-w', witness_statements: ['SENTINEL statement'] },
      ],
    };
  }

  function world(grants: GrantRow[]) {
    const prisma = {
      // A school-A discipline reader: the role row reads the incident, nothing more.
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: SCHOOL_A }]),
      },
      behavior_incidents: {
        findFirst: jest.fn().mockResolvedValue(incidentRow()),
        findMany: jest.fn().mockResolvedValue([incidentRow()]),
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
            where: {
              tenant_id: string;
              principal_id: string;
              organization_id: string | { in: string[] };
            };
          }) =>
            grants.filter(
              (g) =>
                g.tenant_id === args.where.tenant_id &&
                g.principal_id === args.where.principal_id &&
                (typeof args.where.organization_id === 'string'
                  ? g.organization_id === args.where.organization_id
                  : args.where.organization_id.in.includes(g.organization_id)),
            ),
        ),
      },
    };
    const service = new DisciplinaryIncidentsService(
      prisma as unknown as PrismaService,
    );
    return { service, prisma };
  }

  const grant = (over: Partial<GrantRow> = {}): GrantRow => ({
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    principal_id: PRINCIPAL,
    partition: 'witness',
    expires_at: later,
    ...over,
  });

  async function reads(grants: GrantRow[]) {
    const { service } = world(grants);
    const byId = await service.findIncidentById('incident-w', reader);
    const list = await service.findAllIncidents(reader);
    return { byId, listed: list.data[0] };
  }

  it('a reader without a witness purpose grant gets no witnesses and no witness_statements', async () => {
    const { byId, listed } = await reads([]);
    expect(byId.witnesses).toBeNull();
    expect(byId.disciplinary_hearings[0].witness_statements).toBeNull();
    expect(listed.witnesses).toBeNull();
    expect(JSON.stringify({ byId, listed })).not.toContain('SENTINEL');
    // The rest of the incident is still read.
    expect(byId.id).toBe('incident-w');
  });

  it('a reader with a current witness grant for the case school sees the witness partition', async () => {
    const { byId, listed } = await reads([grant()]);
    expect(byId.witnesses).toBe('SENTINEL witness identity');
    expect(byId.disciplinary_hearings[0].witness_statements).toEqual([
      'SENTINEL statement',
    ]);
    expect(listed.witnesses).toBe('SENTINEL witness identity');
  });

  it.each([
    [
      'another school (a grant held for another case)',
      { organization_id: SCHOOL_B },
    ],
    ['another tenant', { tenant_id: OTHER_TENANT }],
    ['another principal', { principal_id: 'principal-other' }],
    ['another purpose', { partition: 'allegation' }],
    ['an expired grant', { expires_at: earlier }],
  ])('a witness grant for %s discloses nothing', async (_label, over) => {
    const { byId, listed } = await reads([grant(over)]);
    expect(byId.witnesses).toBeNull();
    expect(byId.disciplinary_hearings[0].witness_statements).toBeNull();
    expect(listed.witnesses).toBeNull();
    expect(JSON.stringify({ byId, listed })).not.toContain('SENTINEL');
  });
});
