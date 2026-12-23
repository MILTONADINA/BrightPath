import { governedResearchFixture } from './university-governance-readers.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { UniversityResearchReviewCorrectionService } from './university-research-review-correction.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import type { CreateReviewCorrectionDto } from './dto/university-research-review-correction.dto';
import { STAFF_FEEDBACK_AUDIENCES } from './dto/university-research-review.dto';
import { FEEDBACK_AUDIENCES } from './research-review.helper';
import { correctionDigest } from './university-research-review-correction.helper';

/**
 * FR-006 / US-77.3 - a correction or appeal keeps the original panel decision
 * and never implies data-collection permission, exercised through
 * UniversityResearchReviewCorrectionService (the real write and read path).
 */
describe('FR-006 review corrections keep the original outcome (UniversityResearchReviewCorrectionService)', () => {
  let service: UniversityResearchReviewCorrectionService;

  const TENANT = 'tenant-1';
  const USER = 'user-1';
  const ORG = 'org-a';
  const PROJECT = 'proj-1';
  const REVIEW = '22222222-2222-4222-8222-222222222222';
  const STAFF = 'staff-panel';
  const CORRECTION = '33333333-3333-4333-8333-333333333333';
  const INTENT = '44444444-4444-4444-8444-444444444444';
  const CONTEXT = universityTestContext(TENANT, USER, 'hod', ORG);

  const project = {
    id: PROJECT,
    supervisor_id: 'staff-sup',
    proposal_version: 2,
    student_program_enrollments: {
      student_id: 'student-1',
      programs: { organization_id: ORG },
    },
  };

  const review = {
    id: REVIEW,
    project_id: PROJECT,
    organization_id: ORG,
    decision: 'reject',
    examined_version: 2,
  };

  const baseDto: CreateReviewCorrectionDto = {
    intent_id: INTENT,
    kind: 'appeal',
    reasons: ['The sampling frame was described in section 3'],
  };

  const mockTx = {
    research_review_corrections: { create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };

  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    ...governedResearchFixture(),
    research_panel_members: { findFirst: jest.fn() },
    research_proposal_reviews: { findFirst: jest.fn() },
    research_review_corrections: { findFirst: jest.fn(), findMany: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchReviewCorrectionService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityResearchReviewCorrectionService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.research_proposal_reviews.findFirst.mockResolvedValue(review);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: STAFF });
    mockPrisma.research_panel_members.findFirst.mockResolvedValue({
      id: 'pm-1',
    });
    mockPrisma.research_review_corrections.findFirst.mockResolvedValue(null);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(mockTx),
    );
    mockTx.research_review_corrections.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: CORRECTION,
        review_id: data.review_id,
        kind: data.kind,
        reasons: data.reasons,
        created_at: new Date('2026-11-10T12:00:00Z'),
        intent_digest: data.intent_digest,
      }),
    );
  });

  it('records an appeal bound to the review and leaves the original decision untouched', async () => {
    const result = await service.recordCorrection(
      CONTEXT,
      PROJECT,
      REVIEW,
      baseDto,
    );

    expect(result.original_decision).toBe('reject');
    expect(result.implies_collection).toBe(false);
    expect(result.correction).toMatchObject({
      id: CORRECTION,
      review_id: REVIEW,
      kind: 'appeal',
      implies_collection: false,
    });
    const created = mockTx.research_review_corrections.create.mock.calls[0][0];
    expect(created.data).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      project_id: PROJECT,
      review_id: REVIEW,
      actor_id: STAFF,
    });
    // The decision row is never written: the only writes are the new correction and its audit row.
    expect(mockTx.research_review_corrections.create).toHaveBeenCalledTimes(1);
    expect(mockTx.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'research.review.correction_recorded',
          resource_type: 'research_review_correction',
        }),
      }),
    );
  });

  it('denies a correction without a live panel authority and creates nothing', async () => {
    mockPrisma.research_panel_members.findFirst.mockResolvedValue(null);

    await expect(
      service.recordCorrection(CONTEXT, PROJECT, REVIEW, baseDto),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_AUTHORITY_MISSING });
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses an unexplained correction (no non-blank reason) and creates nothing', async () => {
    await expect(
      service.recordCorrection(CONTEXT, PROJECT, REVIEW, {
        ...baseDto,
        reasons: ['   '],
      }),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_REASON_REQUIRED });
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('returns 404 for a review that is not on this project and school', async () => {
    mockPrisma.research_proposal_reviews.findFirst.mockResolvedValue(null);

    const error = await service
      .recordCorrection(CONTEXT, PROJECT, REVIEW, baseDto)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    const where =
      mockPrisma.research_proposal_reviews.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      id: REVIEW,
      tenant_id: TENANT,
      organization_id: ORG,
      project_id: PROJECT,
    });
  });

  it('replays the same intent to the committed record without writing again', async () => {
    const digest = correctionDigest(REVIEW, baseDto);
    mockPrisma.research_review_corrections.findFirst.mockResolvedValueOnce({
      id: CORRECTION,
      review_id: REVIEW,
      kind: 'appeal',
      reasons: baseDto.reasons,
      created_at: new Date('2026-11-10T12:00:00Z'),
      intent_digest: digest,
    });

    const result = await service.recordCorrection(
      CONTEXT,
      PROJECT,
      REVIEW,
      baseDto,
    );

    expect(result.correction.id).toBe(CORRECTION);
    expect(result.original_decision).toBe('reject');
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a different payload reusing a committed intent', async () => {
    mockPrisma.research_review_corrections.findFirst.mockResolvedValueOnce({
      id: CORRECTION,
      review_id: REVIEW,
      kind: 'appeal',
      reasons: baseDto.reasons,
      created_at: new Date('2026-11-10T12:00:00Z'),
      intent_digest: 'f'.repeat(64),
    });

    await expect(
      service.recordCorrection(CONTEXT, PROJECT, REVIEW, baseDto),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_INTENT_CONFLICT });
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('pages corrections at no more than 100 per page and keeps the review unchanged', async () => {
    mockPrisma.research_review_corrections.findMany.mockResolvedValue([]);

    const page = await service.listCorrections(CONTEXT, PROJECT, REVIEW, {
      limit: 100,
      offset: 0,
    });

    expect(page).toEqual({ items: [], limit: 100, offset: 0 });
    const args =
      mockPrisma.research_review_corrections.findMany.mock.calls[0][0];
    expect(args.take).toBe(100);
    expect(args.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      project_id: PROJECT,
      review_id: REVIEW,
    });
  });

  it('derives the staff feedback audiences from FEEDBACK_AUDIENCES and never releases student feedback', () => {
    expect(FEEDBACK_AUDIENCES).toContain('student_self');
    expect(STAFF_FEEDBACK_AUDIENCES).not.toContain('student_self');
    expect(STAFF_FEEDBACK_AUDIENCES).toEqual(
      FEEDBACK_AUDIENCES.filter((a) => a !== 'student_self'),
    );
  });
});
