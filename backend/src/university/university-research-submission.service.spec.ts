import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { validate } from 'class-validator';
import { UniversityResearchSubmissionService } from './university-research-submission.service';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import { SubmitThesisDto } from './dto/university-research-submission.dto';
import { submissionDigest } from './university-research-submission.helper';

/**
 * FR-011 / US-77.6 - idempotent exact-bytes thesis submission through
 * UniversityResearchSubmissionService (the real write path, with the DTO validation
 * the controller applies). Only the enrolled student may submit; identical bytes
 * replay one version and one receipt; a different digest is the next version; an
 * intent reused for different bytes conflicts; a refusal writes no row.
 */
const TENANT = 'tenant-1';
const USER = 'user-1';
const ORG = 'org-a';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const STUDENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PROGRAMME = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SUPERVISOR = '33333333-3333-4333-8333-333333333333';
const SUBMIT_INTENT = '44444444-4444-4444-8444-444444444444';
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

function dto(value: Partial<SubmitThesisDto> = {}): SubmitThesisDto {
  return Object.assign(new SubmitThesisDto(), {
    intent_id: SUBMIT_INTENT,
    content_digest: BYTES_ONE,
    ...value,
  });
}

function version(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id: '66666666-6666-4666-8666-666666666666',
    project_id: PROJECT,
    version: 1,
    content_digest: BYTES_ONE,
    receipt_id: `receipt:${BYTES_ONE.slice(0, 16)}:1`,
    intent_id: OTHER_INTENT,
    intent_digest: submissionDigest(PROJECT, dto({ intent_id: OTHER_INTENT })),
    created_at: new Date('2026-11-10T12:00:00Z'),
    ...overrides,
  };
}

describe('FR-011 / US-77.6 thesis submission (UniversityResearchSubmissionService)', () => {
  let service: UniversityResearchSubmissionService;

  const mockTx = {
    $queryRaw: jest.fn(),
    research_thesis_submissions: { findFirst: jest.fn(), create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };

  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    research_thesis_submissions: { findFirst: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };

  /** Routes findFirst by the predicate the service used: bytes, intent or latest. */
  function mockStored(stored: {
    sameBytes?: Record<string, unknown> | null;
    reusedIntent?: Record<string, unknown> | null;
    latest?: Record<string, unknown> | null;
  }) {
    const pick = (where: Record<string, unknown>) => {
      if (where.content_digest !== undefined) return stored.sameBytes ?? null;
      if (where.intent_id !== undefined) return stored.reusedIntent ?? null;
      return stored.latest ?? null;
    };
    mockTx.research_thesis_submissions.findFirst.mockImplementation(
      async ({ where }: { where: Record<string, unknown> }) => pick(where),
    );
  }

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchSubmissionService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityResearchSubmissionService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    mockPrisma.research_thesis_submissions.findFirst.mockResolvedValue(null);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(mockTx),
    );
    mockTx.$queryRaw.mockResolvedValue([{ id: PROJECT }]);
    mockStored({});
    mockTx.research_thesis_submissions.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: '77777777-7777-4777-8777-777777777777',
        created_at: new Date('2026-11-10T12:00:00Z'),
        ...data,
      }),
    );
  });

  it('FR-011 records version 1 with a version-bound receipt under a row lock and audits success', async () => {
    const view = await service.submit(CONTEXT, PROJECT, dto());

    expect(mockTx.$queryRaw).toHaveBeenCalled();
    expect(mockTx.research_thesis_submissions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        version: 1,
        content_digest: BYTES_ONE,
        receipt_id: `receipt:${BYTES_ONE.slice(0, 16)}:1`,
        submitted_by: USER,
        intent_id: SUBMIT_INTENT,
      }),
    });
    expect(view).toMatchObject({
      version: 1,
      receipt_id: `receipt:${BYTES_ONE.slice(0, 16)}:1`,
    });
    expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'research.submission.created',
        status: 'success',
      }),
    });
  });

  it('FR-011 a replay of the exact bytes under a new intent returns the same version and receipt and writes nothing', async () => {
    mockStored({ sameBytes: version() });

    const view = await service.submit(CONTEXT, PROJECT, dto());

    expect(view).toMatchObject({
      version: 1,
      receipt_id: `receipt:${BYTES_ONE.slice(0, 16)}:1`,
    });
    expect(mockTx.research_thesis_submissions.create).not.toHaveBeenCalled();
    expect(mockTx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('US-77.6 a retry with the committed intent returns the committed row without opening a transaction', async () => {
    mockPrisma.research_thesis_submissions.findFirst.mockResolvedValue(
      version({
        intent_id: SUBMIT_INTENT,
        intent_digest: submissionDigest(PROJECT, dto()),
      }),
    );

    const view = await service.submit(CONTEXT, PROJECT, dto());

    expect(view).toMatchObject({ version: 1 });
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    expect(mockTx.research_thesis_submissions.create).not.toHaveBeenCalled();
  });

  it('FR-011 a non-student replaying a committed intent is refused before any stored receipt is returned', async () => {
    mockPrisma.students.findFirst.mockResolvedValue(null);
    mockPrisma.research_thesis_submissions.findFirst.mockResolvedValue(
      version({
        intent_id: SUBMIT_INTENT,
        intent_digest: submissionDigest(PROJECT, dto()),
      }),
    );

    await expect(service.submit(CONTEXT, PROJECT, dto())).rejects.toMatchObject(
      { code: ErrorCode.RESEARCH_AUTHORITY_MISSING },
    );
    expect(
      mockPrisma.research_thesis_submissions.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('FR-011 different bytes after version 1 become version 2 and do not replace version 1', async () => {
    mockStored({ latest: version() });

    const view = await service.submit(
      CONTEXT,
      PROJECT,
      dto({ content_digest: BYTES_TWO }),
    );

    expect(mockTx.research_thesis_submissions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ version: 2, content_digest: BYTES_TWO }),
    });
    expect(view).toMatchObject({ version: 2 });
  });

  it('US-77.6 an intent already used for different bytes conflicts and writes nothing', async () => {
    mockPrisma.research_thesis_submissions.findFirst.mockResolvedValue(
      version({
        intent_id: SUBMIT_INTENT,
        intent_digest: submissionDigest(
          PROJECT,
          dto({ content_digest: BYTES_TWO }),
        ),
      }),
    );

    await expect(service.submit(CONTEXT, PROJECT, dto())).rejects.toMatchObject(
      { code: ErrorCode.RESEARCH_INTENT_CONFLICT },
    );
    expect(mockTx.research_thesis_submissions.create).not.toHaveBeenCalled();
  });

  it('FR-011 a caller who is not the enrolled student is refused AUTHORITY_MISSING, audited, and writes no version', async () => {
    mockPrisma.students.findFirst.mockResolvedValue(null);

    await expect(service.submit(CONTEXT, PROJECT, dto())).rejects.toMatchObject(
      { code: ErrorCode.RESEARCH_AUTHORITY_MISSING },
    );
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    expect(mockTx.research_thesis_submissions.create).not.toHaveBeenCalled();
    expect(mockPrisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'research.submission.denied',
        status: 'denied',
      }),
    });
  });

  it('FR-011 the student lookup is scoped to the caller profile and the tenant', async () => {
    await service.submit(CONTEXT, PROJECT, dto());

    expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
      where: { profile_id: USER, tenant_id: TENANT, deleted_at: null },
      select: { id: true },
    });
  });

  it('FR-011 DTO: the digest must be 64 lowercase hex and the intent a UUID', async () => {
    expect(await validate(dto())).toHaveLength(0);
    expect(
      await validate(dto({ content_digest: 'not-a-digest' })),
    ).not.toHaveLength(0);
    expect(
      await validate(dto({ content_digest: 'A'.repeat(64) })),
    ).not.toHaveLength(0);
    expect(await validate(dto({ intent_id: 'not-a-uuid' }))).not.toHaveLength(
      0,
    );
  });
});
