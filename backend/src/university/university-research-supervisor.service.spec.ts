import { academicProgramme } from './academic-programme.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { validate } from 'class-validator';
import { UniversityResearchSupervisorService } from './university-research-supervisor.service';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import { AssignSupervisorDto } from './dto/university-research-supervisor.dto';
import { supervisorDigest } from './research-supervisor.helper';

/**
 * FR-004 / FR-018 / US-77.2 - supervisor assignment through
 * UniversityResearchSupervisorService (the real write path, with the DTO
 * validation the controller applies). Authority is the SUPERVISOR_ASSIGN
 * capability; the rule, qualifications, conflicts and capacity are read in the
 * same transaction that writes the assignment, and a refusal writes no row.
 */
// FR-038: the session's live second factor, proven for these unit cases.
jest.mock('../auth/mfa-session-proof.helper', () => ({
  loadSessionAssurance: jest.fn(() => Promise.resolve({ elevation: {} })),
}));

const TENANT = 'tenant-1';
const USER = 'user-1';
const ORG = 'org-a';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const SUPERVISOR = '33333333-3333-4333-8333-333333333333';
const STUDENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PROGRAMME = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ASSIGN_INTENT = '44444444-4444-4444-8444-444444444444';
const OTHER_INTENT = '55555555-5555-4555-8555-555555555555';
const CONTEXT = universityTestContext(TENANT, USER, 'registrar', ORG);

const project = {
  id: PROJECT,
  supervisor_id: 'staff-old',
  proposal_version: 2,
  academic_programs: academicProgramme(PROGRAMME, TENANT, ORG),
  student_program_enrollments: {
    student_id: STUDENT,
    program_id: PROGRAMME,
    programs: { organization_id: ORG },
  },
};

function ruleRow(overrides: Record<string, unknown> = {}) {
  return {
    version: 3,
    qualifications: ['phd'],
    capacity: 2,
    co_supervisor_allowed: true,
    requires_proposal_review: false,
    valid_from: new Date('2020-01-01T00:00:00Z'),
    valid_to: null,
    ...overrides,
  };
}

function dto(value: Partial<AssignSupervisorDto> = {}): AssignSupervisorDto {
  return Object.assign(new AssignSupervisorDto(), {
    intent_id: ASSIGN_INTENT,
    supervisor_id: SUPERVISOR,
    role: 'supervisor',
    proposal_version: 2,
    reason: 'Qualified and within capacity',
    ...value,
  });
}

describe('FR-004 / FR-018 / US-77.2 supervisor assignment (UniversityResearchSupervisorService)', () => {
  let service: UniversityResearchSupervisorService;

  const mockTx = {
    research_policy_events: { findFirst: jest.fn(), count: jest.fn() },
    $queryRaw: jest.fn(),
    staff: { findFirst: jest.fn(), findMany: jest.fn() },
    supervision_rules: { findFirst: jest.fn() },
    staff_research_qualifications: { findMany: jest.fn() },
    supervisor_conflict_declarations: { findMany: jest.fn() },
    supervisor_assignments: {
      count: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    examiner_appointments: { findMany: jest.fn() },
    students: { findFirst: jest.fn() },
    $executeRaw: jest.fn(),
    research_proposal_versions: { findFirst: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };

  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    research_governance_decisions: { findFirst: jest.fn() },
    research_capability_grants: { findMany: jest.fn() },
    supervisor_assignments: { findFirst: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockTx.research_policy_events.findFirst.mockResolvedValue({
      id: 'publication',
      transition: 'publish',
      valid_to: null,
    });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchSupervisorService,
        UniversityResearchCapabilityService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityResearchSupervisorService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.research_capability_grants.findMany.mockResolvedValue([
      {
        organization_id: ORG,
        valid_from: new Date('2020-01-01T00:00:00Z'),
        valid_to: null,
        revoked_at: null,
      },
    ]);
    mockPrisma.supervisor_assignments.findFirst.mockResolvedValue(null);
    mockTx.supervisor_assignments.findFirst.mockImplementation((query) =>
      mockPrisma.supervisor_assignments.findFirst(query),
    );
    mockTx.supervisor_assignments.findMany.mockResolvedValue([]);
    mockTx.examiner_appointments.findMany.mockResolvedValue([]);
    mockTx.students.findFirst.mockResolvedValue(null);
    mockTx.staff.findMany.mockResolvedValue([]);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn({ ...mockPrisma, ...mockTx }),
    );
    mockTx.$queryRaw.mockResolvedValue([
      {
        id: SUPERVISOR,
        proposal_version: 2,
        academic_program_id: PROGRAMME,
        student_id: STUDENT,
      },
    ]);
    mockTx.staff.findFirst.mockResolvedValue({
      id: SUPERVISOR,
      user_id: 'user-supervisor',
    });
    mockTx.supervision_rules.findFirst.mockResolvedValue(ruleRow());
    mockTx.staff_research_qualifications.findMany.mockResolvedValue([
      {
        code: 'phd',
        valid_from: new Date('2019-01-01T00:00:00Z'),
        valid_to: null,
      },
    ]);
    mockTx.supervisor_conflict_declarations.findMany.mockResolvedValue([]);
    mockTx.supervisor_assignments.count.mockResolvedValue(0);
    mockTx.research_proposal_versions.findFirst.mockResolvedValue(null);
    mockTx.supervisor_assignments.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: '66666666-6666-4666-8666-666666666666',
        created_at: new Date('2026-11-10T12:00:00Z'),
        ...data,
      }),
    );
  });

  // Feature 30 FR-069 / AS-R4-AC8. Ids with letters, so case can differ; the
  // fake staff read ignores case as a uuid column does.
  describe('N2 nobody appoints themselves', () => {
    const ACCOUNT = 'dddddddd-1111-4111-8111-111111111111';
    const OWN_STAFF = 'eeeeeeee-2222-4222-8222-222222222222';

    beforeEach(() => {
      mockTx.staff.findFirst.mockImplementation(
        async ({ where }: { where: { id: string } }) =>
          where.id.toLowerCase() === OWN_STAFF
            ? { id: OWN_STAFF, user_id: ACCOUNT }
            : null,
      );
    });

    it.each([
      ['their own staff row', OWN_STAFF, ACCOUNT],
      ['their own staff row in capitals', OWN_STAFF.toUpperCase(), ACCOUNT],
      [
        'their own staff row from a session in capitals',
        OWN_STAFF,
        ACCOUNT.toUpperCase(),
      ],
    ])(
      'N2 refuses an assigner who names %s as supervisor',
      async (_name, supervisorId, account) => {
        await expect(
          service.assign(
            universityTestContext(TENANT, account, 'registrar', ORG),
            PROJECT,
            dto({ supervisor_id: supervisorId }),
          ),
        ).rejects.toMatchObject({
          code: ErrorCode.RESEARCH_SUPERVISOR_NOT_ELIGIBLE,
        });
        expect(mockTx.supervisor_assignments.create).not.toHaveBeenCalled();
        expect(mockTx.audit_logs.create).toHaveBeenCalledTimes(1);
      },
    );
  });

  it('FR-004 denies an assignment with no SUPERVISOR_ASSIGN grant, before any effect', async () => {
    mockPrisma.research_capability_grants.findMany.mockResolvedValue([]);
    await expect(service.assign(CONTEXT, PROJECT, dto())).rejects.toMatchObject(
      {
        code: ErrorCode.RESEARCH_AUTHORITY_MISSING,
        details: { missingCapability: 'research.supervisor.assign' },
      },
    );
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    expect(mockPrisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'research.authority.denied',
          status: 'denied',
        }),
      }),
    );
  });

  it('FR-004 refuses an approval that names a stale proposal version (VERSION_CONFLICT)', async () => {
    await expect(
      service.assign(CONTEXT, PROJECT, dto({ proposal_version: 1 })),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_VERSION_CONFLICT });
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-004 refuses an approval with a blank reason (REASON_REQUIRED)', async () => {
    await expect(
      service.assign(CONTEXT, PROJECT, dto({ reason: '   ' })),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_REASON_REQUIRED });
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-004 the DTO refuses a blank reason and an unknown role at the boundary', async () => {
    const errors = await validate(
      dto({ reason: '', role: 'chair' as 'supervisor' }),
    );
    expect(errors.map((error) => error.property).sort()).toEqual([
      'reason',
      'role',
    ]);
  });

  it('FR-018 refuses with RULE_NOT_CONFIGURED when the programme has no current rule (no default)', async () => {
    mockTx.supervision_rules.findFirst.mockResolvedValue(null);
    await expect(service.assign(CONTEXT, PROJECT, dto())).rejects.toMatchObject(
      { code: ErrorCode.RESEARCH_RULE_NOT_CONFIGURED },
    );
    expect(mockTx.supervisor_assignments.create).not.toHaveBeenCalled();
    expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'research.supervisor.denied',
        status: 'denied',
        changes: { code: 'RULE_NOT_CONFIGURED' },
      }),
    });
  });

  it('FR-018 a rule with no capacity is refused as RULE_NOT_CONFIGURED (capacity is never defaulted)', async () => {
    mockTx.supervision_rules.findFirst.mockResolvedValue(
      ruleRow({ capacity: null }),
    );
    await expect(service.assign(CONTEXT, PROJECT, dto())).rejects.toMatchObject(
      { code: ErrorCode.RESEARCH_RULE_NOT_CONFIGURED },
    );
    expect(mockTx.supervisor_assignments.create).not.toHaveBeenCalled();
  });

  it('FR-018 refuses at capacity with CAPACITY_EXCEEDED and writes no assignment', async () => {
    mockTx.supervisor_assignments.count.mockResolvedValue(2);
    await expect(service.assign(CONTEXT, PROJECT, dto())).rejects.toMatchObject(
      { code: ErrorCode.RESEARCH_CAPACITY_EXCEEDED },
    );
    expect(mockTx.supervisor_assignments.create).not.toHaveBeenCalled();
  });

  it('FR-018 locks the supervisor row before reading the load, so concurrent assignments are serialised', async () => {
    await service.assign(CONTEXT, PROJECT, dto());
    expect(mockTx.$queryRaw).toHaveBeenCalledTimes(1);
    const lock = mockTx.$queryRaw.mock.invocationCallOrder[0];
    const load =
      mockTx.supervisor_assignments.count.mock.invocationCallOrder[0];
    expect(lock).toBeLessThan(load);
  });

  it('FR-004 refuses a supervisor with a declared conflict with the student (CONFLICT_OF_INTEREST)', async () => {
    mockTx.supervisor_conflict_declarations.findMany.mockResolvedValue([
      { person_id: STUDENT },
    ]);
    await expect(service.assign(CONTEXT, PROJECT, dto())).rejects.toMatchObject(
      { code: ErrorCode.RESEARCH_CONFLICT_OF_INTEREST },
    );
    expect(mockTx.supervisor_assignments.create).not.toHaveBeenCalled();
  });

  it('FR-004 refuses a supervisor whose required qualification has expired (SUPERVISOR_NOT_ELIGIBLE)', async () => {
    mockTx.staff_research_qualifications.findMany.mockResolvedValue([
      {
        code: 'phd',
        valid_from: new Date('2019-01-01T00:00:00Z'),
        valid_to: new Date('2020-06-01T00:00:00Z'),
      },
    ]);
    await expect(service.assign(CONTEXT, PROJECT, dto())).rejects.toMatchObject(
      {
        code: ErrorCode.RESEARCH_SUPERVISOR_NOT_ELIGIBLE,
      },
    );
    expect(mockTx.supervisor_assignments.create).not.toHaveBeenCalled();
  });

  it('FR-004 refuses a supervisor outside the project school as SUPERVISOR_NOT_ELIGIBLE', async () => {
    mockTx.staff.findFirst.mockResolvedValue(null);
    await expect(service.assign(CONTEXT, PROJECT, dto())).rejects.toMatchObject(
      {
        code: ErrorCode.RESEARCH_SUPERVISOR_NOT_ELIGIBLE,
      },
    );
    expect(mockTx.supervisor_assignments.create).not.toHaveBeenCalled();
    expect(mockTx.staff.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
        }),
      }),
    );
  });

  it('FR-018 writes the assignment with its rule and proposal version and audits it in the same transaction', async () => {
    const view = await service.assign(CONTEXT, PROJECT, dto());
    expect(view).toMatchObject({
      supervisor_id: SUPERVISOR,
      rule_version: 3,
      proposal_version: 2,
    });
    expect(mockTx.supervisor_assignments.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: ORG,
        project_id: PROJECT,
        supervisor_id: SUPERVISOR,
        role: 'supervisor',
        rule_version: 3,
        proposal_version: 2,
        intent_id: ASSIGN_INTENT,
      }),
    });
    expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'research.supervisor.assigned',
        status: 'success',
      }),
    });
  });

  it('US-77.2 a co-supervisor is refused when the rule does not allow one', async () => {
    mockTx.supervision_rules.findFirst.mockResolvedValue(
      ruleRow({ co_supervisor_allowed: false }),
    );
    await expect(
      service.assign(CONTEXT, PROJECT, dto({ role: 'co_supervisor' })),
    ).rejects.toMatchObject({
      code: ErrorCode.RESEARCH_SUPERVISOR_NOT_ELIGIBLE,
    });
    expect(mockTx.supervisor_assignments.create).not.toHaveBeenCalled();
  });

  it('US-77.2 a replay of the committed intent returns the committed assignment and writes nothing', async () => {
    const digest = supervisorDigest(PROJECT, dto());
    mockPrisma.supervisor_assignments.findFirst.mockResolvedValue({
      id: '66666666-6666-4666-8666-666666666666',
      project_id: PROJECT,
      supervisor_id: SUPERVISOR,
      role: 'supervisor',
      valid_from: new Date('2026-11-10T12:00:00Z'),
      valid_to: null,
      rule_version: 3,
      proposal_version: 2,
      created_at: new Date('2026-11-10T12:00:00Z'),
      intent_digest: digest,
    });
    const view = await service.assign(CONTEXT, PROJECT, dto());
    expect(view.id).toBe('66666666-6666-4666-8666-666666666666');
    // The stored row is read under the lock; nothing is written again.
    expect(mockTx.supervisor_assignments.create).not.toHaveBeenCalled();
  });

  it('US-77.2 the same intent with a different body is an intent conflict', async () => {
    mockPrisma.supervisor_assignments.findFirst.mockResolvedValue({
      id: '66666666-6666-4666-8666-666666666666',
      intent_digest: 'b'.repeat(64),
    });
    await expect(
      service.assign(CONTEXT, PROJECT, dto({ intent_id: OTHER_INTENT })),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_INTENT_CONFLICT });
  });
});
