import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { validate } from 'class-validator';
import { UniversityResearchCorrectionService } from './university-research-correction.service';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import { ResubmitCorrectionDto } from './dto/university-research-correction.dto';
import { correctionDigest } from './university-research-correction.helper';

/**
 * FR-015 / US-77.8 - corrections bound to the examined version through
 * UniversityResearchCorrectionService (the real write path, with the DTO validation
 * the controller applies). The examined version is the latest thesis submission.
 * A superseded base is a version conflict; a replay returns the same cycle; the
 * wrong authority refuses without touching any version.
 */
const TENANT = 'tenant-1';
const USER = 'user-1';
const ORG = 'org-a';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const STUDENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PROGRAMME = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SUPERVISOR = '33333333-3333-4333-8333-333333333333';
const CORRECT_INTENT = '44444444-4444-4444-8444-444444444444';
const OTHER_INTENT = '55555555-5555-4555-8555-555555555555';
const BYTES_ONE = 'a'.repeat(64);
const BYTES_TWO = 'b'.repeat(64);
const CONTEXT = universityTestContext(TENANT, USER, 'student', ORG);

const project = {
  id: PROJECT,
  supervisor_id: SUPERVISOR,
  proposal_version: 2,
  student_program_enrollments: {
    student_id: STUDENT,
    program_id: PROGRAMME,
    programs: { organization_id: ORG },
  },
};

function dto(
  value: Partial<ResubmitCorrectionDto> = {},
): ResubmitCorrectionDto {
  return Object.assign(new ResubmitCorrectionDto(), {
    intent_id: CORRECT_INTENT,
    base_version: 1,
    content_digest: BYTES_TWO,
    ...value,
  });
}

function cycle(overrides: Record<string, unknown> = {}) {
  return {
    id: '88888888-8888-4888-8888-888888888888',
    project_id: PROJECT,
    base_version: 1,
    resubmitted_version: 1,
    content_digest: BYTES_TWO,
    intent_id: OTHER_INTENT,
    intent_digest: correctionDigest(PROJECT, dto({ intent_id: OTHER_INTENT })),
    created_at: new Date('2026-11-10T12:00:00Z'),
    ...overrides,
  };
}

describe('FR-015 / US-77.8 corrections (UniversityResearchCorrectionService)', () => {
  let service: UniversityResearchCorrectionService;

  const mockTx = {
    $queryRaw: jest.fn(),
    research_thesis_submissions: { findFirst: jest.fn() },
    research_correction_cycles: { findFirst: jest.fn(), create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };

  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    research_correction_cycles: { findFirst: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };

  /** Routes the transaction reads: latest submission, same intent, latest cycle. */
  function mockState(state: {
    latestSubmission?: { version: number } | null;
    sameIntent?: Record<string, unknown> | null;
    latestCycle?: Record<string, unknown> | null;
  }) {
    mockTx.research_thesis_submissions.findFirst.mockResolvedValue(
      state.latestSubmission ?? null,
    );
    mockTx.research_correction_cycles.findFirst.mockImplementation(
      async ({ where }: { where: Record<string, unknown> }) =>
        where.intent_id !== undefined
          ? (state.sameIntent ?? null)
          : (state.latestCycle ?? null),
    );
  }

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchCorrectionService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityResearchCorrectionService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    mockPrisma.research_correction_cycles.findFirst.mockResolvedValue(null);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(mockTx),
    );
    mockTx.$queryRaw.mockResolvedValue([{ id: PROJECT }]);
    mockState({ latestSubmission: { version: 1 } });
    mockTx.research_correction_cycles.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: '99999999-9999-4999-8999-999999999999',
        created_at: new Date('2026-11-10T12:00:00Z'),
        ...data,
      }),
    );
  });

  it('FR-015 records a correction against the examined base as resubmitted version 1 and audits success', async () => {
    const view = await service.resubmit(CONTEXT, PROJECT, dto());

    expect(mockTx.research_correction_cycles.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        base_version: 1,
        resubmitted_version: 1,
        content_digest: BYTES_TWO,
        intent_id: CORRECT_INTENT,
      }),
    });
    expect(view).toMatchObject({ base_version: 1, resubmitted_version: 1 });
    expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'research.correction.created',
        status: 'success',
      }),
    });
  });

  it('US-77.8 a superseded base returns RESEARCH.VERSION.CONFLICT, writes nothing, and changes no submission version', async () => {
    mockState({ latestSubmission: { version: 2 } });

    await expect(
      service.resubmit(CONTEXT, PROJECT, dto({ base_version: 1 })),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_VERSION_CONFLICT });
    expect(mockTx.research_correction_cycles.create).not.toHaveBeenCalled();
    expect(mockTx.research_thesis_submissions.findFirst).toHaveBeenCalledTimes(
      1,
    );
    expect(mockPrisma.audit_logs.create).not.toHaveBeenCalled();
    expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'research.correction.denied',
        status: 'denied',
      }),
    });
  });

  it('US-77.8 a correction when no examined version exists is a version conflict', async () => {
    mockState({ latestSubmission: null });

    await expect(
      service.resubmit(CONTEXT, PROJECT, dto({ base_version: 1 })),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_VERSION_CONFLICT });
    expect(mockTx.research_correction_cycles.create).not.toHaveBeenCalled();
  });

  it('US-77.8 a replay of the same intent against its exact base returns the same resubmitted version without a transaction', async () => {
    mockPrisma.research_correction_cycles.findFirst.mockResolvedValue(
      cycle({
        intent_id: CORRECT_INTENT,
        intent_digest: correctionDigest(PROJECT, dto()),
        resubmitted_version: 3,
      }),
    );

    const view = await service.resubmit(CONTEXT, PROJECT, dto());

    expect(view).toMatchObject({ base_version: 1, resubmitted_version: 3 });
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    expect(mockTx.research_correction_cycles.create).not.toHaveBeenCalled();
  });

  it('FR-015 a later correction is resubmitted version 2 and keeps the earlier cycle', async () => {
    mockState({
      latestSubmission: { version: 1 },
      latestCycle: cycle({ resubmitted_version: 1 }),
    });

    const view = await service.resubmit(
      CONTEXT,
      PROJECT,
      dto({ intent_id: '66666666-6666-4666-8666-666666666666' }),
    );

    expect(mockTx.research_correction_cycles.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ resubmitted_version: 2 }),
    });
    expect(view).toMatchObject({ resubmitted_version: 2 });
  });

  it('FR-015 wrong authority (not the enrolled student) refuses without a replay or a version write', async () => {
    mockPrisma.students.findFirst.mockResolvedValue(null);
    mockPrisma.research_correction_cycles.findFirst.mockResolvedValue(
      cycle({
        intent_id: CORRECT_INTENT,
        intent_digest: correctionDigest(PROJECT, dto()),
      }),
    );

    await expect(
      service.resubmit(CONTEXT, PROJECT, dto()),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_AUTHORITY_MISSING });
    expect(
      mockPrisma.research_correction_cycles.findFirst,
    ).not.toHaveBeenCalled();
    expect(mockTx.research_correction_cycles.create).not.toHaveBeenCalled();
    expect(mockPrisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('US-77.8 an intent reused for different corrected bytes conflicts and writes nothing', async () => {
    mockPrisma.research_correction_cycles.findFirst.mockResolvedValue(
      cycle({
        intent_id: CORRECT_INTENT,
        intent_digest: correctionDigest(
          PROJECT,
          dto({ content_digest: BYTES_ONE }),
        ),
      }),
    );

    await expect(
      service.resubmit(CONTEXT, PROJECT, dto()),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_INTENT_CONFLICT });
    expect(mockTx.research_correction_cycles.create).not.toHaveBeenCalled();
  });

  it('FR-015 DTO: the base must be an integer of at least 1, the digest 64 lowercase hex, the intent a UUID', async () => {
    expect(await validate(dto())).toHaveLength(0);
    expect(await validate(dto({ base_version: 0 }))).not.toHaveLength(0);
    expect(await validate(dto({ base_version: 1.5 }))).not.toHaveLength(0);
    expect(
      await validate(dto({ content_digest: 'Z'.repeat(64) })),
    ).not.toHaveLength(0);
    expect(await validate(dto({ intent_id: 'not-a-uuid' }))).not.toHaveLength(
      0,
    );
  });
});
