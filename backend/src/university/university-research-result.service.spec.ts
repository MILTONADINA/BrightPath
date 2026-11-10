import { Test, TestingModule } from '@nestjs/testing';
import { validate } from 'class-validator';
import { UniversityResearchResultService } from './university-research-result.service';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import {
  IssueResearchResultDto,
  ResultReasonDto,
} from './dto/university-research-result.dto';
import { resultDigest } from './university-research-result.helper';

/**
 * FR-016 / US-77.9 - immutable research result through
 * UniversityResearchResultService (the real write path, with the DTO validation
 * the controller applies). Authority is the RESULT_ISSUE capability; a result is
 * a new version recorded only once a decision exists; a refusal writes no row;
 * approval alone leaves the award pending.
 */
const TENANT = 'tenant-1';
const USER = 'user-1';
const ORG = 'org-a';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const RESULT_INTENT = '44444444-4444-4444-8444-444444444444';
const OTHER_INTENT = '55555555-5555-4555-8555-555555555555';
const CONTEXT = universityTestContext(TENANT, USER, 'board', ORG);

const project = {
  id: PROJECT,
  supervisor_id: 'staff-old',
  proposal_version: 2,
  student_program_enrollments: {
    student_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    program_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    programs: { organization_id: ORG },
  },
};

function dto(
  value: Partial<IssueResearchResultDto> = {},
): IssueResearchResultDto {
  const reasons = value.reasons ?? [
    { text: 'Method is sound', source_ref: 'board-minute-2026-11-02' },
  ];
  return Object.assign(new IssueResearchResultDto(), {
    intent_id: RESULT_INTENT,
    outcome_label: 'Accepted for award consideration',
    ...value,
    reasons: reasons.map((reason) =>
      Object.assign(new ResultReasonDto(), reason),
    ),
  });
}

function grant() {
  return {
    organization_id: ORG,
    valid_from: new Date('2020-01-01T00:00:00Z'),
    valid_to: null,
    revoked_at: null,
  };
}

describe('FR-016 / US-77.9 research result (UniversityResearchResultService)', () => {
  let service: UniversityResearchResultService;

  const mockTx = {
    $queryRaw: jest.fn(),
    research_results: { findFirst: jest.fn(), create: jest.fn() },
    research_proposal_versions: { findFirst: jest.fn() },
    audit_logs: { create: jest.fn() },
  };

  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    research_capability_grants: { findMany: jest.fn() },
    research_results: { findFirst: jest.fn() },
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchResultService,
        UniversityResearchCapabilityService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityResearchResultService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.research_capability_grants.findMany.mockResolvedValue([grant()]);
    mockPrisma.research_results.findFirst.mockResolvedValue(null);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(mockTx),
    );
    mockTx.$queryRaw.mockResolvedValue([{ id: PROJECT }]);
    mockTx.research_results.findFirst.mockResolvedValue(null);
    mockTx.research_proposal_versions.findFirst.mockResolvedValue({
      id: 'approved-version',
    });
    mockTx.research_results.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: '66666666-6666-4666-8666-666666666666',
        created_at: new Date('2026-11-10T12:00:00Z'),
        ...data,
      }),
    );
  });

  it('FR-016 US-77.9 issues version 1 with source-bound reasons and leaves the award pending', async () => {
    const result = await service.issue(CONTEXT, PROJECT, dto());

    expect(mockTx.research_results.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        version: 1,
        award_projection: 'rule_not_configured',
        reasons: [
          {
            text: 'Method is sound',
            sourceRef: 'board-minute-2026-11-02',
          },
        ],
        intent_digest: resultDigest(PROJECT, dto()),
      }),
    });
    expect(result).toMatchObject({
      version: 1,
      award_projection: 'rule_not_configured',
      reasons: [
        { text: 'Method is sound', source_ref: 'board-minute-2026-11-02' },
      ],
    });
    expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'research.result.issued',
        status: 'success',
      }),
    });
  });

  it('FR-016 denies a result without the RESULT_ISSUE capability and writes no row', async () => {
    mockPrisma.research_capability_grants.findMany.mockResolvedValue([]);

    await expect(service.issue(CONTEXT, PROJECT, dto())).rejects.toMatchObject({
      code: ErrorCode.RESEARCH_AUTHORITY_MISSING,
    });
    expect(mockTx.research_results.create).not.toHaveBeenCalled();
    expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'research.result.denied',
        status: 'denied',
        changes: { code: 'AUTHORITY_MISSING' },
      }),
    });
  });

  it('FR-016 refuses a result until a board decision is recorded (OUTCOME_NOT_ISSUED)', async () => {
    mockTx.research_proposal_versions.findFirst.mockResolvedValue(null);

    await expect(service.issue(CONTEXT, PROJECT, dto())).rejects.toMatchObject({
      code: ErrorCode.RESEARCH_OUTCOME_NOT_ISSUED,
    });
    expect(mockTx.research_results.create).not.toHaveBeenCalled();
  });

  it('FR-016 refuses a reason whose source reference is blank (REASON_REQUIRED)', async () => {
    await expect(
      service.issue(
        CONTEXT,
        PROJECT,
        dto({ reasons: [{ text: 'Sound', source_ref: '   ' }] }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_REASON_REQUIRED });
    expect(mockTx.research_results.create).not.toHaveBeenCalled();
  });

  it('FR-016 issues the next immutable version and never edits a prior one', async () => {
    mockTx.research_results.findFirst.mockResolvedValue({
      version: 2,
      outcome_label: 'Revise',
      reasons: [],
      issued_by: USER,
    });

    await service.issue(CONTEXT, PROJECT, dto());

    expect(mockTx.$queryRaw).toHaveBeenCalled();
    expect(mockTx.research_results.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ version: 3 }),
    });
  });

  it('FR-016 replays a committed intent and refuses a reused intent with different content', async () => {
    const committed = {
      id: '66666666-6666-4666-8666-666666666666',
      project_id: PROJECT,
      version: 1,
      outcome_label: 'Accepted for award consideration',
      reasons: [
        { text: 'Method is sound', sourceRef: 'board-minute-2026-11-02' },
      ],
      award_projection: 'rule_not_configured',
      issued_by: USER,
      intent_digest: resultDigest(PROJECT, dto()),
      created_at: new Date('2026-11-10T12:00:00Z'),
    };
    mockPrisma.research_results.findFirst.mockResolvedValue(committed);

    await expect(service.issue(CONTEXT, PROJECT, dto())).resolves.toMatchObject(
      { version: 1 },
    );
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();

    await expect(
      service.issue(
        CONTEXT,
        PROJECT,
        dto({ intent_id: OTHER_INTENT, outcome_label: 'Revise' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_INTENT_CONFLICT });
  });

  it('FR-016 DTO: requires at least one reason and a source for each', async () => {
    const empty = await validate(dto({ reasons: [] }));
    expect(empty.length).toBeGreaterThan(0);
    const unsourced = await validate(
      dto({ reasons: [{ text: 'Sound', source_ref: '' }] }),
    );
    expect(unsourced.length).toBeGreaterThan(0);
    expect(await validate(dto())).toHaveLength(0);
  });
});
