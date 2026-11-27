import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { LmsQuizAuthoringService } from './lms-quiz-authoring.service';
import * as authority from './lms-quiz-authority.helper';

jest.mock('./lms-quiz-authority.helper');
jest.mock('./lms-quiz-policy.helper', () => ({
  policyCreateData: jest.fn((_s, quizId, version) => ({
    quiz_id: quizId,
    version_no: version,
  })),
  policyView: jest.fn((row) => ({ id: row.id, quiz_id: row.quiz_id })),
}));
jest.mock('../lms/lms-accommodation-partition.helper', () => ({
  assertAccommodationPartition: jest.fn(),
}));

const scope = { tenantId: 't', organizationId: 'o', userId: 'u' };
const quiz = {
  id: 'q1',
  tenant_id: 't',
  organization_id: 'o',
  class_id: 'c',
  subject_id: 's',
  offering_id: null,
  title: 'T',
  assessment_category_version: 'cat',
  status: 'DRAFT',
  row_version: 1,
  created_at: new Date(0),
  updated_at: new Date(0),
};
const uniqueP2002 = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

function mk() {
  const prisma: Record<string, any> = {
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: 't' }) },
    classes: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'o' }),
    },
    subjects: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ departments: { organization_id: 'o' } }),
    },
    lms_quizzes: {
      findFirst: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    lms_quiz_policy_versions: { findFirst: jest.fn(), create: jest.fn() },
    lms_quiz_audit_events: { create: jest.fn() },
  };
  prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
  const svc = new LmsQuizAuthoringService(
    prisma as never,
    {} as never,
    {} as never,
  );
  (authority.authorizeAuthorForAnchor as jest.Mock).mockResolvedValue({
    scope,
    creatorAssignmentVersion: 1,
  });
  (authority.authorizeAuthorForQuiz as jest.Mock).mockResolvedValue({
    scope,
    quiz,
    creatorAssignmentVersion: 1,
  });
  return { prisma, svc };
}
const createDto = {
  intent_id: 'i',
  title: 'T',
  assessment_category_version: 'cat',
  class_id: 'c',
  subject_id: 's',
} as never;

describe('create race', () => {
  it('rethrows non-unique create failures', async () => {
    const { prisma, svc } = mk();
    prisma.lms_quizzes.findFirst.mockResolvedValue(null);
    const boom = new Error('boom');
    prisma.lms_quizzes.create.mockRejectedValue(boom);
    await expect(svc.create('u', createDto)).rejects.toBe(boom);
  });

  it('converges on the winner after a unique violation', async () => {
    const { prisma, svc } = mk();
    prisma.lms_quizzes.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...quiz, creator_principal_id: 'u' });
    prisma.lms_quizzes.create.mockRejectedValue(uniqueP2002());
    const res = await svc.create('u', createDto);
    expect(res).toMatchObject({ id: 'q1' });
    expect(prisma.lms_quizzes.findFirst.mock.calls[1][0].where).toEqual({
      tenant_id: 't',
      organization_id: 'o',
      intent_id: 'i',
    });
  });

  it('rethrows the violation when no winner is visible in this school', async () => {
    const { prisma, svc } = mk();
    prisma.lms_quizzes.findFirst.mockResolvedValue(null);
    const err = uniqueP2002();
    prisma.lms_quizzes.create.mockRejectedValue(err);
    await expect(svc.create('u', createDto)).rejects.toBe(err);
  });
});

describe('update', () => {
  const dto = { title: 'New' } as never;
  it('refuses to edit a non-draft quiz', async () => {
    const { prisma, svc } = mk();
    (authority.authorizeAuthorForQuiz as jest.Mock).mockResolvedValue({
      scope,
      quiz: { ...quiz, status: 'PUBLISHED' },
    });
    await expect(svc.update('u', 'q1', dto)).rejects.toMatchObject({
      code: ErrorCode.QUIZ_NOT_DRAFT,
    });
    expect(prisma.lms_quizzes.updateMany).not.toHaveBeenCalled();
  });

  it('applies a compare-and-set edit inside the tenant and school', async () => {
    const { prisma, svc } = mk();
    prisma.lms_quizzes.updateMany.mockResolvedValue({ count: 1 });
    prisma.lms_quizzes.findFirst.mockResolvedValue({ ...quiz, title: 'New' });
    const res = await svc.update('u', 'q1', {
      title: 'New',
      assessment_category_version: 'cat2',
      expected_row_version: 1,
    } as never);
    expect(res).toMatchObject({ id: 'q1' });
    expect(prisma.lms_quizzes.updateMany.mock.calls[0][0].where).toMatchObject({
      id: 'q1',
      tenant_id: 't',
      organization_id: 'o',
      status: 'DRAFT',
      row_version: 1,
    });
    expect(prisma.lms_quiz_audit_events.create).toHaveBeenCalled();
  });

  it('reports a lost compare-and-set as a conflict', async () => {
    const { prisma, svc } = mk();
    prisma.lms_quizzes.updateMany.mockResolvedValue({ count: 0 });
    await expect(svc.update('u', 'q1', dto)).rejects.toMatchObject({
      code: ErrorCode.QUIZ_INTENT_CONFLICT,
    });
    expect(prisma.lms_quiz_audit_events.create).not.toHaveBeenCalled();
  });
});

describe('bindPolicy', () => {
  const body = (over: Record<string, unknown> = {}) =>
    ({
      intent_id: 'i',
      max_score: '10',
      score_precision: 2,
      opens_at: '2026-11-01T08:00:00Z',
      closes_at: '2026-11-01T10:00:00Z',
      accommodation_policy_ref: 'a',
      ...over,
    }) as never;

  it('refuses a max score more precise than the bound precision', async () => {
    const { prisma, svc } = mk();
    await expect(
      svc.bindPolicy(
        'u',
        'q1',
        body({ max_score: '10.123', score_precision: 1 }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.QUIZ_PUBLICATION_REFUSED,
    });
    await expect(
      svc.bindPolicy('u', 'q1', body({ max_score: 'abc' })),
    ).rejects.toMatchObject({ code: ErrorCode.QUIZ_PUBLICATION_REFUSED });
    expect(prisma.lms_quiz_policy_versions.create).not.toHaveBeenCalled();
  });

  it('replays the same policy intent and refuses one bound to another quiz', async () => {
    const { prisma, svc } = mk();
    prisma.lms_quiz_policy_versions.findFirst.mockResolvedValue({
      id: 'p1',
      quiz_id: 'q1',
    });
    expect(await svc.bindPolicy('u', 'q1', body())).toEqual({
      id: 'p1',
      quiz_id: 'q1',
    });
    expect(
      prisma.lms_quiz_policy_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: 't', organization_id: 'o', intent_id: 'i' });
    prisma.lms_quiz_policy_versions.findFirst.mockResolvedValue({
      id: 'p2',
      quiz_id: 'other',
    });
    await expect(svc.bindPolicy('u', 'q1', body())).rejects.toMatchObject({
      status: 409,
    });
    expect(prisma.lms_quiz_policy_versions.create).not.toHaveBeenCalled();
  });

  it('binds the next version, and maps a unique race to a conflict', async () => {
    const { prisma, svc } = mk();
    prisma.lms_quiz_policy_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version_no: 2 });
    prisma.lms_quiz_policy_versions.create.mockResolvedValue({
      id: 'p3',
      quiz_id: 'q1',
    });
    expect(await svc.bindPolicy('u', 'q1', body())).toEqual({
      id: 'p3',
      quiz_id: 'q1',
    });
    expect(
      prisma.lms_quiz_policy_versions.create.mock.calls[0][0].data,
    ).toMatchObject({ quiz_id: 'q1', version_no: 3 });

    prisma.lms_quiz_policy_versions.findFirst
      .mockReset()
      .mockResolvedValue(null);
    prisma.lms_quiz_policy_versions.create.mockRejectedValue(uniqueP2002());
    await expect(svc.bindPolicy('u', 'q1', body())).rejects.toMatchObject({
      code: ErrorCode.QUIZ_INTENT_CONFLICT,
    });
    const boom = new Error('boom');
    prisma.lms_quiz_policy_versions.create.mockRejectedValue(boom);
    await expect(svc.bindPolicy('u', 'q1', body())).rejects.toBe(boom);
  });
});
