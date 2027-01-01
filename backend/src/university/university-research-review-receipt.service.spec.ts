import { academicProgramme } from './academic-programme.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { validate } from 'class-validator';
import { UniversityResearchReviewReceiptService } from './university-research-review-receipt.service';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import { ResearchReviewReceiptDto } from './dto/university-research-review-receipt.dto';

/**
 * FR-013 / US-77.6 - review receipts through UniversityResearchReviewReceiptService
 * (the real write path, with the DTO validation the controller applies). The state is
 * the pure evaluateReviewState verdict over the latest receipt event and the
 * programme examiner rule: a lost receipt, an omitted viva or an unconfigured rule
 * stays pending with the original examiner identity.
 */
const TENANT = 'tenant-1';
const USER = 'user-1';
const ORG = 'org-a';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const APPOINTMENT = '66666666-6666-4666-8666-666666666666';
const EXAMINER = '77777777-7777-4777-8777-777777777777';
const RECEIPT_INTENT = '44444444-4444-4444-8444-444444444444';
const CONTEXT = universityTestContext(TENANT, USER, 'registrar', ORG);
const FUTURE = '2099-01-01T00:00:00.000Z';
const PAST = '2020-01-01T00:00:00.000Z';

const project = {
  id: PROJECT,
  supervisor_id: '33333333-3333-4333-8333-333333333333',
  proposal_version: 2,
  academic_programs: academicProgramme(
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    TENANT,
    ORG,
  ),
  student_program_enrollments: {
    student_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    program_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    programs: { organization_id: ORG },
  },
};
const appointment = {
  rule_version: 4,
  id: APPOINTMENT,
  examiner_id: EXAMINER,
  external: true,
};

function dto(
  value: Partial<ResearchReviewReceiptDto> = {},
): ResearchReviewReceiptDto {
  return Object.assign(new ResearchReviewReceiptDto(), {
    intent_id: RECEIPT_INTENT,
    due_at: FUTURE,
    receipt_received: true,
    viva_recorded: true,
    ...value,
  });
}

function receiptRow(overrides: Record<string, unknown> = {}) {
  return {
    id: '88888888-8888-4888-8888-888888888888',
    appointment_id: APPOINTMENT,
    due_at: new Date(FUTURE),
    receipt_received: true,
    viva_recorded: true,
    intent_digest: 'x',
    ...overrides,
  };
}

describe('FR-013 / US-77.6 review receipts (UniversityResearchReviewReceiptService)', () => {
  let service: UniversityResearchReviewReceiptService;

  const mockTx = {
    $queryRaw: jest.fn(),
    research_review_receipts: { findFirst: jest.fn(), create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };
  const mockPrisma = {
    research_policy_events: { findFirst: jest.fn(), count: jest.fn() },
    research_projects: { findFirst: jest.fn() },
    research_governance_decisions: { findFirst: jest.fn() },
    research_capability_grants: { findMany: jest.fn() },
    examiner_appointments: { findFirst: jest.fn() },
    examiner_rules: { findFirst: jest.fn() },
    research_review_receipts: { findFirst: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockPrisma.research_policy_events.findFirst.mockResolvedValue({
      id: 'publication',
      transition: 'publish',
      valid_to: null,
    });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchReviewReceiptService,
        UniversityResearchCapabilityService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityResearchReviewReceiptService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.research_capability_grants.findMany.mockResolvedValue([
      {
        organization_id: ORG,
        valid_from: new Date('2020-01-01T00:00:00Z'),
        valid_to: null,
        revoked_at: null,
      },
    ]);
    mockPrisma.examiner_appointments.findFirst.mockResolvedValue(appointment);
    mockPrisma.examiner_rules.findFirst.mockResolvedValue({
      id: 'publication',
      version: 4,
      external_examiner_required: true,
      viva_required: true,
    });
    mockPrisma.research_review_receipts.findFirst.mockResolvedValue(null);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(mockTx),
    );
    mockTx.$queryRaw.mockResolvedValue([{ id: PROJECT }]);
    mockTx.research_review_receipts.findFirst.mockResolvedValue(null);
    mockTx.research_review_receipts.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) =>
        receiptRow({
          due_at: data.due_at,
          receipt_received: data.receipt_received,
          viva_recorded: data.viva_recorded,
        }),
    );
  });

  it('FR-013 completes the review only when the receipt is held and the required viva is recorded, audited in the same transaction', async () => {
    const view = await service.record(CONTEXT, PROJECT, APPOINTMENT, dto());

    expect(view).toMatchObject({
      appointment_id: APPOINTMENT,
      state: 'completed',
      examiner: { examinerRef: EXAMINER.slice(0, 8), purpose: 'examination' },
    });
    expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'research.review.receipt.recorded',
        status: 'success',
      }),
    });
    expect(mockTx.research_review_receipts.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: ORG,
        appointment_id: APPOINTMENT,
      }),
    });
  });

  it('US-77.6 keeps a lost receipt pending with the original examiner identity and a visible overdue deadline', async () => {
    const view = await service.record(
      CONTEXT,
      PROJECT,
      APPOINTMENT,
      dto({ due_at: PAST, receipt_received: false }),
    );

    expect(view).toMatchObject({
      state: 'pending',
      reason: 'receipt_missing',
      overdue: true,
      examiner: { examinerRef: EXAMINER.slice(0, 8) },
    });
  });

  it('FR-013 keeps an omitted viva pending when the rule requires one', async () => {
    const view = await service.record(
      CONTEXT,
      PROJECT,
      APPOINTMENT,
      dto({ viva_recorded: false }),
    );

    expect(view).toMatchObject({ state: 'pending', reason: 'viva_missing' });
    expect(mockPrisma.examiner_rules.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
      organization_id: ORG,
      programme_id: project.student_program_enrollments.program_id,
      version: 4,
    });
    expect(
      mockPrisma.research_policy_events.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      family: 'examiner_rules',
      transition: 'publish',
      id: 'publication',
    });
  });

  it('FR-013 keeps the review pending when the programme rule is not configured (no default)', async () => {
    mockPrisma.examiner_rules.findFirst.mockResolvedValue(null);

    const view = await service.record(CONTEXT, PROJECT, APPOINTMENT, dto());

    expect(view).toMatchObject({
      state: 'pending',
      reason: 'rule_not_configured',
    });
  });

  it('FR-013 reads a pending receipt_missing state, never overdue, before any receipt event exists', async () => {
    const view = await service.state(CONTEXT, PROJECT, APPOINTMENT);

    expect(view).toMatchObject({
      state: 'pending',
      reason: 'receipt_missing',
      overdue: false,
      due_at: null,
    });
  });

  it('FR-013 reads the latest receipt event for the state, inside tenant and school predicates', async () => {
    mockPrisma.research_review_receipts.findFirst.mockResolvedValue(
      receiptRow(),
    );

    const view = await service.state(CONTEXT, PROJECT, APPOINTMENT);

    expect(view).toMatchObject({ state: 'completed' });
    expect(mockPrisma.research_review_receipts.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          project_id: PROJECT,
          appointment_id: APPOINTMENT,
        }),
      }),
    );
    expect(mockPrisma.examiner_appointments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          project_id: PROJECT,
        }),
      }),
    );
  });

  it('US-77.6 refuses an actor without the examiner capability before any write or read of the state', async () => {
    mockPrisma.research_capability_grants.findMany.mockResolvedValue([]);

    await expect(
      service.record(CONTEXT, PROJECT, APPOINTMENT, dto()),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: ErrorCode.RESEARCH_AUTHORITY_MISSING,
      }),
    });
    await expect(
      service.state(CONTEXT, PROJECT, APPOINTMENT),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: ErrorCode.RESEARCH_AUTHORITY_MISSING,
      }),
    });
    expect(mockTx.research_review_receipts.create).not.toHaveBeenCalled();
  });

  it('FR-013 answers 404 for an appointment outside the project scope', async () => {
    mockPrisma.examiner_appointments.findFirst.mockResolvedValue(null);

    await expect(
      service.record(CONTEXT, PROJECT, APPOINTMENT, dto()),
    ).rejects.toThrow('Examiner appointment not found');
  });

  it('FR-013 replays a committed intent without a second write and refuses a changed payload for the same intent', async () => {
    const first = await service.record(CONTEXT, PROJECT, APPOINTMENT, dto());
    const digest = (
      mockTx.research_review_receipts.create.mock.calls[0][0] as {
        data: { intent_digest: string };
      }
    ).data.intent_digest;
    mockTx.research_review_receipts.create.mockClear();
    mockPrisma.research_review_receipts.findFirst.mockResolvedValue(
      receiptRow({ intent_digest: digest }),
    );

    const replay = await service.record(CONTEXT, PROJECT, APPOINTMENT, dto());
    expect(replay).toEqual(first);
    expect(mockTx.research_review_receipts.create).not.toHaveBeenCalled();

    await expect(
      service.record(
        CONTEXT,
        PROJECT,
        APPOINTMENT,
        dto({ viva_recorded: false }),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: ErrorCode.RESEARCH_INTENT_CONFLICT,
      }),
    });
  });

  it('US-77.6 refuses a later event that withdraws a receipt already held, audits the denial and writes no row', async () => {
    mockTx.research_review_receipts.findFirst.mockResolvedValue(receiptRow());

    await expect(
      service.record(
        CONTEXT,
        PROJECT,
        APPOINTMENT,
        dto({ receipt_received: false }),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: ErrorCode.RESEARCH_VERSION_CONFLICT,
      }),
    });
    expect(mockTx.research_review_receipts.create).not.toHaveBeenCalled();
    expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'research.review.receipt.denied',
        status: 'denied',
      }),
    });
  });

  it('FR-013 validates the body: intent, instant and flags are required', async () => {
    const bad = Object.assign(new ResearchReviewReceiptDto(), {
      intent_id: 'nope',
      due_at: 'tomorrow',
      receipt_received: 'yes',
    });
    const errors = await validate(bad);
    expect(errors.map((error) => error.property).sort()).toEqual([
      'due_at',
      'intent_id',
      'receipt_received',
      'viva_recorded',
    ]);
  });
});
