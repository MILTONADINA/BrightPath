import { governedResearchFixture } from './university-governance-readers.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { UniversityResearchReviewService } from './university-research-review.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import type { CreateResearchReviewDto } from './dto/university-research-review.dto';

/**
 * FR-006 / FR-005 / US-77.3 - reasoned, audience-bound panel feedback, exercised
 * through UniversityResearchReviewService (the real write and read path).
 */
describe('FR-006 panel decision feedback (UniversityResearchReviewService)', () => {
  let service: UniversityResearchReviewService;

  const TENANT = 'tenant-1';
  const USER = 'user-1';
  const ORG = 'org-a';
  const PROJECT = 'proj-1';
  const STAFF = 'staff-panel';
  const INTENT = '11111111-1111-4111-8111-111111111111';
  const REVIEW = '22222222-2222-4222-8222-222222222222';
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

  const mockTx = {
    research_proposal_reviews: { create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };

  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    ...governedResearchFixture(),
    research_panel_members: { findFirst: jest.fn() },
    research_proposal_reviews: { findFirst: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };

  const baseDto: CreateResearchReviewDto = {
    intent_id: INTENT,
    examined_version: 2,
    decision: 'require_revision',
    reasons: ['Sampling frame is not described'],
    feedback_audiences: ['supervisor_assigned'],
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchReviewService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityResearchReviewService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: STAFF });
    mockPrisma.research_panel_members.findFirst.mockResolvedValue({
      id: 'pm-1',
    });
    mockPrisma.research_proposal_reviews.findFirst.mockResolvedValue(null);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(mockTx),
    );
    mockTx.research_proposal_reviews.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: REVIEW,
        project_id: PROJECT,
        examined_version: data.examined_version,
        decision: data.decision,
        appeal_state: data.appeal_state,
        feedback_audiences: data.feedback_audiences,
        reasons: data.reasons,
        internal_notes: data.internal_notes,
        intent_digest: data.intent_digest,
        created_at: new Date('2026-11-10T00:00:00Z'),
      }),
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-006 loads the project only inside the tenant and the caller school', async () => {
    await service.createReview(CONTEXT, PROJECT, baseDto);
    const where = mockPrisma.research_projects.findFirst.mock.calls[0][0].where;
    expect(where.tenant_id).toBe(TENANT);
    expect(JSON.stringify(where)).toContain(ORG);
  });

  it('FR-006 answers 404 for a project outside the caller school (no existence leak)', async () => {
    mockPrisma.research_projects.findFirst.mockResolvedValue(null);
    await expect(
      service.createReview(CONTEXT, PROJECT, baseDto),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-006 denies a decision without a live panel authority and names the missing decision', async () => {
    mockPrisma.research_panel_members.findFirst.mockResolvedValue(null);
    const error = await service
      .createReview(CONTEXT, PROJECT, baseDto)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.RESEARCH_AUTHORITY_MISSING,
    );
    expect((error as DomainException).details).toEqual({
      pendingDecision: 'panel review authority',
    });
    expect(mockTx.research_proposal_reviews.create).not.toHaveBeenCalled();
  });

  it('FR-006 refuses a refusal or revision without reasons', async () => {
    await expect(
      service.createReview(CONTEXT, PROJECT, {
        ...baseDto,
        reasons: ['   '],
      }),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_REASON_REQUIRED });
    expect(mockTx.research_proposal_reviews.create).not.toHaveBeenCalled();
  });

  it('FR-006 denies a stale examined version with a version conflict', async () => {
    await expect(
      service.createReview(CONTEXT, PROJECT, {
        ...baseDto,
        examined_version: 1,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_VERSION_CONFLICT });
  });

  it('FR-006 records a refusal with reasons, an open appeal state and an audit entry in the transaction', async () => {
    const view = await service.createReview(CONTEXT, PROJECT, baseDto);
    expect(view.appeal_state).toBe('open');
    expect(view.decision).toBe('require_revision');
    expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'research.review.decided',
        resource_type: 'research_proposal_review',
        tenant_id: TENANT,
      }),
    });
  });

  it('FR-006 an approval needs no reasons and closes with not_applicable appeal state', async () => {
    const view = await service.createReview(CONTEXT, PROJECT, {
      ...baseDto,
      decision: 'approve',
      reasons: [],
      feedback_audiences: [],
    });
    expect(view.appeal_state).toBe('not_applicable');
  });

  it('FR-006 never returns internal notes in the decision view', async () => {
    const view = await service.createReview(CONTEXT, PROJECT, {
      ...baseDto,
      internal_notes: 'panel member is distrustful of the student',
    });
    expect(JSON.stringify(view)).not.toContain('distrustful');
  });

  it('FR-006 releases reasons only to an audience the decision named', async () => {
    mockPrisma.research_proposal_reviews.findFirst.mockResolvedValue({
      id: REVIEW,
      project_id: PROJECT,
      examined_version: 2,
      decision: 'require_revision',
      appeal_state: 'open',
      reasons: ['Sampling frame is not described'],
      feedback_audiences: ['supervisor_assigned'],
      internal_notes: 'internal',
      created_at: new Date(),
    });
    const released = await service.feedbackFor(
      CONTEXT,
      PROJECT,
      REVIEW,
      'supervisor_assigned',
    );
    expect(released.reasons).toEqual(['Sampling frame is not described']);
    expect(JSON.stringify(released)).not.toContain('internal');

    await expect(
      service.feedbackFor(CONTEXT, PROJECT, REVIEW, 'registrar_scope'),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_AUTHORITY_MISSING });
  });

  it('FR-006 replay of the same intent returns the committed decision without a second write', async () => {
    const first = await service.createReview(CONTEXT, PROJECT, baseDto);
    const digest =
      mockTx.research_proposal_reviews.create.mock.calls[0][0].data
        .intent_digest;
    mockPrisma.research_proposal_reviews.findFirst.mockResolvedValue({
      ...first,
      intent_digest: digest,
      project_id: PROJECT,
      reasons: baseDto.reasons,
      feedback_audiences: ['supervisor_assigned'],
    });
    mockTx.research_proposal_reviews.create.mockClear();
    const replay = await service.createReview(CONTEXT, PROJECT, baseDto);
    expect(replay.id).toBe(REVIEW);
    expect(mockTx.research_proposal_reviews.create).not.toHaveBeenCalled();
  });

  it('FR-006 the same intent with a different payload is an intent conflict', async () => {
    mockPrisma.research_proposal_reviews.findFirst.mockResolvedValue({
      id: REVIEW,
      project_id: PROJECT,
      intent_digest: 'a-different-digest',
    });
    await expect(
      service.createReview(CONTEXT, PROJECT, baseDto),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_INTENT_CONFLICT });
  });
});
