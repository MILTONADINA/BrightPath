import { academicProgramme } from './academic-programme.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { validate } from 'class-validator';
import { UniversityResearchExaminerService } from './university-research-examiner.service';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import { AppointExaminerDto } from './dto/university-research-examiner.dto';
import { examinerDigest } from './university-research-examiner.helper';

/**
 * FR-012 / FR-013 - examiner appointment through UniversityResearchExaminerService
 * (the real write path, with the DTO validation the controller applies). Authority
 * is the EXAMINER_APPOINT capability; the rule has no default; the supervisor and a
 * declared conflict cannot be appointed; a refusal writes no row; the view is minimised.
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
const EXAMINER = '77777777-7777-4777-8777-777777777777';
const APPOINT_INTENT = '44444444-4444-4444-8444-444444444444';
const OTHER_INTENT = '55555555-5555-4555-8555-555555555555';
const CONTEXT = universityTestContext(TENANT, USER, 'registrar', ORG);

const project = {
  id: PROJECT,
  supervisor_id: SUPERVISOR,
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
    version: 4,
    external_examiner_required: true,
    viva_required: true,
    ...overrides,
  };
}

function dto(value: Partial<AppointExaminerDto> = {}): AppointExaminerDto {
  return Object.assign(new AppointExaminerDto(), {
    intent_id: APPOINT_INTENT,
    examiner_id: EXAMINER,
    external: true,
    ...value,
  });
}

describe('FR-012 / FR-013 examiner appointment (UniversityResearchExaminerService)', () => {
  let service: UniversityResearchExaminerService;

  const mockTx = {
    research_policy_events: { findFirst: jest.fn(), count: jest.fn() },
    $queryRaw: jest.fn(),
    staff: { findFirst: jest.fn(), findMany: jest.fn() },
    examiner_rules: { findFirst: jest.fn() },
    supervisor_conflict_declarations: { findMany: jest.fn() },
    examiner_appointments: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    supervisor_assignments: { findMany: jest.fn() },
    students: { findFirst: jest.fn() },
    $executeRaw: jest.fn(),
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };

  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    research_governance_decisions: { findFirst: jest.fn() },
    research_capability_grants: { findMany: jest.fn() },
    examiner_appointments: { findFirst: jest.fn() },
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
        UniversityResearchExaminerService,
        UniversityResearchCapabilityService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityResearchExaminerService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.research_capability_grants.findMany.mockResolvedValue([
      {
        organization_id: ORG,
        valid_from: new Date('2020-01-01T00:00:00Z'),
        valid_to: null,
        revoked_at: null,
      },
    ]);
    mockPrisma.examiner_appointments.findFirst.mockResolvedValue(null);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) =>
        fn({
          research_capability_grants: mockPrisma.research_capability_grants,
          research_governance_decisions:
            mockPrisma.research_governance_decisions,
          ...mockTx,
        }),
    );
    mockTx.examiner_appointments.findFirst.mockImplementation((query) =>
      mockPrisma.examiner_appointments.findFirst(query),
    );
    mockTx.examiner_appointments.findMany.mockResolvedValue([]);
    mockTx.supervisor_assignments.findMany.mockResolvedValue([]);
    mockTx.students.findFirst.mockResolvedValue(null);
    mockTx.staff.findMany.mockResolvedValue([]);
    mockTx.$queryRaw.mockResolvedValue([{ id: PROJECT }]);
    // No staff row of the appointee: an external examiner has none.
    mockTx.staff.findFirst.mockResolvedValue(null);
    mockTx.examiner_rules.findFirst.mockResolvedValue(ruleRow());
    mockTx.supervisor_conflict_declarations.findMany.mockResolvedValue([]);
    mockTx.examiner_appointments.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: '66666666-6666-4666-8666-666666666666',
        created_at: new Date('2026-11-10T12:00:00Z'),
        ...data,
      }),
    );
  });

  it('FR-012 appoints an eligible external examiner under the configured rule and returns a minimised view', async () => {
    const view = await service.appoint(CONTEXT, PROJECT, dto());

    expect(mockTx.examiner_appointments.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        examiner_id: EXAMINER,
        external: true,
        rule_version: 4,
      }),
    });
    expect(view).toMatchObject({
      external: true,
      rule_version: 4,
      examiner: { examinerRef: EXAMINER.slice(0, 8), purpose: 'examination' },
    });
    expect(view).not.toHaveProperty('examiner_id');
    expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'research.examiner.appointed',
        status: 'success',
      }),
    });
  });

  it('FR-012 refuses with RULE_NOT_CONFIGURED when no current rule exists (no default), writing no row', async () => {
    mockTx.examiner_rules.findFirst.mockResolvedValue(null);

    await expect(
      service.appoint(CONTEXT, PROJECT, dto()),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_RULE_NOT_CONFIGURED });
    expect(mockTx.examiner_appointments.create).not.toHaveBeenCalled();
    expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'research.examiner.denied',
        status: 'denied',
      }),
    });
  });

  it('FR-012 an undecided external-examiner value is never defaulted (LB-07)', async () => {
    mockTx.examiner_rules.findFirst.mockResolvedValue(
      ruleRow({ external_examiner_required: null }),
    );

    await expect(
      service.appoint(CONTEXT, PROJECT, dto()),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_RULE_NOT_CONFIGURED });
    expect(mockTx.examiner_appointments.create).not.toHaveBeenCalled();
  });

  // Feature 30 FR-069 / AS-R4-AC8. Ids with letters, so case can differ; the
  // fake staff read ignores case as a uuid column does.
  describe('N2 nobody appoints themselves', () => {
    const ACCOUNT = 'dddddddd-1111-4111-8111-111111111111';
    const OWN_STAFF = 'eeeeeeee-2222-4222-8222-222222222222';
    const appoint = (examinerId: string, account = ACCOUNT) =>
      service.appoint(
        universityTestContext(TENANT, account, 'registrar', ORG),
        PROJECT,
        dto({ examiner_id: examinerId, external: false }),
      );
    const expectRefused = async (attempt: Promise<unknown>) => {
      await expect(attempt).rejects.toMatchObject({
        code: ErrorCode.RESEARCH_EXAMINER_NOT_ELIGIBLE,
      });
      expect(mockTx.examiner_appointments.create).not.toHaveBeenCalled();
      expect(mockTx.audit_logs.create).toHaveBeenCalledTimes(1);
    };

    beforeEach(() => {
      mockTx.staff.findFirst.mockImplementation(
        async ({ where }: { where: { id: string } }) =>
          where.id.toLowerCase() === OWN_STAFF ? { user_id: ACCOUNT } : null,
      );
    });

    it.each([
      ['their own staff row', OWN_STAFF],
      ['their own staff row in capitals', OWN_STAFF.toUpperCase()],
      ['their own account id', ACCOUNT],
      ['their own account id in capitals', ACCOUNT.toUpperCase()],
    ])(
      'N2 refuses an appointer who names %s as examiner',
      async (_name, examinerId) => expectRefused(appoint(examinerId)),
    );

    it('N2 refuses the own staff row when the session holds capitals', async () =>
      expectRefused(appoint(OWN_STAFF, ACCOUNT.toUpperCase())));

    it('N2 refuses the supervisor written in capitals as examiner', async () => {
      const supervisor = 'ffffffff-3333-4333-8333-333333333333';
      mockPrisma.research_projects.findFirst.mockResolvedValue({
        ...project,
        supervisor_id: supervisor,
      });
      await expectRefused(appoint(supervisor.toUpperCase()));
    });

    it('N2 reads the appointee inside the tenant and admits another person', async () => {
      await appoint(EXAMINER);
      expect(mockTx.staff.findFirst).toHaveBeenCalledWith({
        where: { id: EXAMINER, tenant_id: TENANT },
        select: { user_id: true, profile_id: true },
      });
      expect(mockTx.examiner_appointments.create).toHaveBeenCalledTimes(1);
    });
  });

  it('FR-012 refuses the supervisor as examiner (EXAMINER_NOT_ELIGIBLE)', async () => {
    await expect(
      service.appoint(CONTEXT, PROJECT, dto({ examiner_id: SUPERVISOR })),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_EXAMINER_NOT_ELIGIBLE });
    expect(mockTx.examiner_appointments.create).not.toHaveBeenCalled();
  });

  it('FR-013 refuses an external examiner where the programme rule does not require one', async () => {
    mockTx.examiner_rules.findFirst.mockResolvedValue(
      ruleRow({ external_examiner_required: false }),
    );

    await expect(
      service.appoint(CONTEXT, PROJECT, dto()),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_EXAMINER_NOT_ELIGIBLE });
    expect(mockTx.examiner_appointments.create).not.toHaveBeenCalled();
  });

  it('FR-012 refuses an examiner who has a declared relationship to the student', async () => {
    mockTx.supervisor_conflict_declarations.findMany.mockResolvedValue([
      { person_id: STUDENT },
    ]);
    await expect(
      service.appoint(CONTEXT, PROJECT, dto()),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_EXAMINER_NOT_ELIGIBLE });
    expect(mockTx.examiner_appointments.create).not.toHaveBeenCalled();
  });

  it('FR-012 denies an appointment without the EXAMINER_APPOINT capability, before any effect', async () => {
    mockPrisma.research_capability_grants.findMany.mockResolvedValue([]);

    await expect(
      service.appoint(CONTEXT, PROJECT, dto()),
    ).rejects.toMatchObject({
      code: ErrorCode.RESEARCH_AUTHORITY_MISSING,
      details: { missingCapability: 'research.examiner.appoint' },
    });
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-012 replays a committed intent and refuses a reused intent with a different body', async () => {
    mockPrisma.examiner_appointments.findFirst.mockResolvedValue({
      id: '66666666-6666-4666-8666-666666666666',
      project_id: PROJECT,
      examiner_id: EXAMINER,
      external: true,
      rule_version: 4,
      created_at: new Date('2026-11-10T12:00:00Z'),
      intent_digest: examinerDigest(PROJECT, dto()),
    });

    await expect(
      service.appoint(CONTEXT, PROJECT, dto()),
    ).resolves.toMatchObject({ rule_version: 4 });
    // The stored row is read under the lock; nothing is written again.
    expect(mockTx.examiner_appointments.create).not.toHaveBeenCalled();

    await expect(
      service.appoint(
        CONTEXT,
        PROJECT,
        dto({ intent_id: OTHER_INTENT, external: false }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_INTENT_CONFLICT });
  });

  it('FR-012 DTO: the examiner must be a UUID and external must be a boolean', async () => {
    expect(await validate(dto({ examiner_id: 'not-a-uuid' }))).not.toHaveLength(
      0,
    );
    const wrongType = Object.assign(new AppointExaminerDto(), {
      ...dto(),
      external: 'yes',
    });
    expect(await validate(wrongType)).not.toHaveLength(0);
    expect(await validate(dto())).toHaveLength(0);
  });
});
