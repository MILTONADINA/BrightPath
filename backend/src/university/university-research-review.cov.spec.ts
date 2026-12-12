import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { UniversityResearchReviewService } from './university-research-review.service';
import * as scopeHelper from './university-research-project-scope.helper';
import * as panel from './research-review.helper';
import * as reviewHelper from './university-research-review.helper';

jest.mock('./university-research-project-scope.helper');
jest.mock('./research-review.helper', () => ({
  ...jest.requireActual('./research-review.helper'),
  evaluatePanelDecision: jest.fn(),
}));
jest.mock('./university-research-review.helper', () => ({
  ...jest.requireActual('./university-research-review.helper'),
  findLivePanelRow: jest.fn(),
  reviewDigest: jest.fn(() => 'digest'),
  reviewView: jest.fn((r: { id: string }) => ({ id: r.id })),
}));

const ctx = {
  tenantId: 't',
  userId: 'u',
  roleRows: [],
  organizationScope: { tenantWide: false, organizationIds: ['o'] },
} as never;
const project = {
  id: 'p1',
  organizationId: 'o',
  proposalVersion: 2,
  studentId: 's',
  supervisorId: 'sv',
};
const dto = {
  intent_id: 'i',
  decision: 'approve',
  examined_version: 2,
} as never;

function mk() {
  const prisma: Record<string, any> = {
    research_proposal_reviews: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    staff: { findFirst: jest.fn().mockResolvedValue({ id: 'm1' }) },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };
  prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
  (scopeHelper.loadResearchProjectInScope as jest.Mock).mockResolvedValue(
    project,
  );
  (reviewHelper.findLivePanelRow as jest.Mock).mockResolvedValue({ id: 'row' });
  (panel.evaluatePanelDecision as jest.Mock).mockReturnValue({
    ok: true,
    appealState: 'none',
  });
  return { prisma, svc: new UniversityResearchReviewService(prisma as never) };
}

describe('createReview write failures', () => {
  it('maps a unique violation to an intent conflict', async () => {
    const { prisma, svc } = mk();
    prisma.research_proposal_reviews.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    await expect(svc.createReview(ctx, 'p1', dto)).rejects.toMatchObject({
      code: ErrorCode.RESEARCH_INTENT_CONFLICT,
    });
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('rethrows other write failures', async () => {
    const { prisma, svc } = mk();
    const boom = new Error('boom');
    prisma.research_proposal_reviews.create.mockRejectedValue(boom);
    await expect(svc.createReview(ctx, 'p1', dto)).rejects.toBe(boom);
  });
});

describe('feedbackFor', () => {
  it('404s when the review is not in the project, tenant and school', async () => {
    const { prisma, svc } = mk();
    await expect(
      svc.feedbackFor(ctx, 'p1', 'rv', 'student' as never),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(
      prisma.research_proposal_reviews.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: 'rv',
      tenant_id: 't',
      organization_id: 'o',
      project_id: 'p1',
    });
  });

  it('denies an audience the decision did not name and releases reasons to a named one, never internal notes', async () => {
    const { prisma, svc } = mk();
    prisma.research_proposal_reviews.findFirst.mockResolvedValue({
      id: 'rv',
      feedback_audiences: ['student'],
      reasons: ['why'],
      appeal_state: 'open',
      internal_notes: 'secret',
    });
    await expect(
      svc.feedbackFor(ctx, 'p1', 'rv', 'supervisor' as never),
    ).rejects.toMatchObject({
      code: ErrorCode.RESEARCH_AUTHORITY_MISSING,
    });
    const res = await svc.feedbackFor(ctx, 'p1', 'rv', 'student' as never);
    expect(res).toEqual({
      review: { id: 'rv' },
      audience: 'student',
      reasons: ['why'],
      appeal_state: 'open',
    });
    expect(JSON.stringify(res)).not.toContain('secret');
  });
});
