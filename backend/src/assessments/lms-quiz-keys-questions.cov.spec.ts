import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { LmsQuizKeysService } from './lms-quiz-keys.service';
import { LmsQuizQuestionsService } from './lms-quiz-questions.service';
import * as authority from './lms-quiz-authority.helper';
import * as modelHelper from './lms-quiz-model.helper';
import * as versionHelper from './lms-quiz-version.helper';

jest.mock('./lms-quiz-authority.helper');
jest.mock('./lms-quiz-question-guard', () => ({
  assertQuestionAuthorable: jest.fn(),
}));
jest.mock('./lms-quiz-version.helper');
jest.mock('./lms-quiz-key-answer-schema.helper', () => ({
  validateKeyPayload: jest.fn(() => ({ ok: true })),
}));
jest.mock('./lms-quiz-model.helper', () => ({
  ...jest.requireActual('./lms-quiz-model.helper'),
  resolveQuizTenant: jest.fn().mockResolvedValue('t'),
  quizSchool: jest.fn().mockResolvedValue('o'),
  requireQuizCapability: jest.fn().mockResolvedValue(undefined),
  loadScopedQuiz: jest.fn().mockResolvedValue({ id: 'q1', status: 'DRAFT' }),
  writeQuizAudit: jest.fn(),
}));

const scope = { tenantId: 't', organizationId: 'o', userId: 'u' };
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
const question = {
  id: 'qq',
  quiz_id: 'q1',
  version_no: 1,
  question_type: 'single_choice',
  payload: {},
};
const keyDto = { intent_id: 'i', key_payload: {}, rubric_ref: null } as never;

describe('LmsQuizKeysService', () => {
  function mk() {
    const prisma: Record<string, any> = {
      lms_questions: { findFirst: jest.fn().mockResolvedValue(question) },
      lms_question_keys: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'k1' }),
      },
    };
    prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
    return {
      prisma,
      svc: new LmsQuizKeysService(prisma as never, {} as never),
    };
  }
  const ack = { question_id: 'qq', version_no: 1, written: true };

  it('answers 404 for a question outside the quiz, tenant or school', async () => {
    const { prisma, svc } = mk();
    prisma.lms_questions.findFirst.mockResolvedValue(null);
    await expect(svc.writeKey('u', 'q1', 'qq', keyDto)).rejects.toMatchObject({
      code: ErrorCode.QUESTION_NOT_FOUND,
    });
    expect(prisma.lms_questions.findFirst.mock.calls[0][0].where).toEqual({
      id: 'qq',
      quiz_id: 'q1',
      tenant_id: 't',
      organization_id: 'o',
    });
  });

  it('acknowledges a replayed key intent without echoing the key, and refuses a different intent', async () => {
    const { prisma, svc } = mk();
    prisma.lms_question_keys.findFirst.mockResolvedValue({ intent_id: 'i' });
    expect(await svc.writeKey('u', 'q1', 'qq', keyDto)).toEqual(ack);
    prisma.lms_question_keys.findFirst.mockResolvedValue({
      intent_id: 'other',
    });
    await expect(svc.writeKey('u', 'q1', 'qq', keyDto)).rejects.toMatchObject({
      code: ErrorCode.QUIZ_INTENT_CONFLICT,
    });
    expect(prisma.lms_question_keys.create).not.toHaveBeenCalled();
  });

  it('converges after a unique race: same intent acks, other intent conflicts, other errors rethrow', async () => {
    const { prisma, svc } = mk();
    prisma.lms_question_keys.create.mockRejectedValue(unique());
    prisma.lms_question_keys.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ intent_id: 'i' });
    expect(await svc.writeKey('u', 'q1', 'qq', keyDto)).toEqual(ack);
    prisma.lms_question_keys.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ intent_id: 'x' });
    await expect(svc.writeKey('u', 'q1', 'qq', keyDto)).rejects.toMatchObject({
      code: ErrorCode.QUIZ_INTENT_CONFLICT,
    });
    prisma.lms_question_keys.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    await expect(svc.writeKey('u', 'q1', 'qq', keyDto)).rejects.toMatchObject({
      code: ErrorCode.QUIZ_INTENT_CONFLICT,
    });
    const boom = new Error('boom');
    prisma.lms_question_keys.create.mockRejectedValue(boom);
    prisma.lms_question_keys.findFirst.mockResolvedValue(null);
    await expect(svc.writeKey('u', 'q1', 'qq', keyDto)).rejects.toBe(boom);
  });

  it('reading a missing key is a 404 and is not audited', async () => {
    const { prisma, svc } = mk();
    prisma.lms_question_keys.findFirst.mockResolvedValue(null);
    await expect(
      svc.readKey('u', 'q1', 'qq', 'moderation'),
    ).rejects.toMatchObject({ code: ErrorCode.QUESTION_NOT_FOUND });
    expect(modelHelper.writeQuizAudit).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      'quiz.key_read',
      expect.anything(),
      expect.anything(),
      expect.anything(),
    );
  });
});

describe('LmsQuizQuestionsService', () => {
  function mk() {
    const prisma: Record<string, any> = {
      lms_questions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      lms_quiz_versions: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
    (authority.authorizeAuthorForQuiz as jest.Mock).mockResolvedValue({
      scope,
      quiz: { id: 'q1', status: 'DRAFT' },
    });
    (versionHelper.loadQuizQuestions as jest.Mock).mockResolvedValue([
      { position: 2, points: '1' },
    ]);
    return {
      prisma,
      svc: new LmsQuizQuestionsService(
        prisma as never,
        {} as never,
        {} as never,
      ),
    };
  }
  const dto = {
    intent_id: 'i',
    prompt: 'p',
    question_type: 'single_choice',
    points: '1',
    payload: {},
    accessibility: {},
  } as never;
  const row = (over: Record<string, unknown> = {}) => ({
    id: 'qq',
    quiz_id: 'q1',
    prompt: 'p',
    question_type: 'single_choice',
    points: '1',
    position: 3,
    version_no: 1,
    payload: {},
    accessibility: {},
    created_at: new Date(0),
    ...over,
  });

  it('refuses adding to a non-draft quiz', async () => {
    const { prisma, svc } = mk();
    (authority.authorizeAuthorForQuiz as jest.Mock).mockResolvedValue({
      scope,
      quiz: { id: 'q1', status: 'PUBLISHED' },
    });
    await expect(svc.addQuestion('u', 'q1', dto)).rejects.toMatchObject({
      code: ErrorCode.QUIZ_NOT_DRAFT,
    });
    expect(prisma.lms_questions.create).not.toHaveBeenCalled();
  });

  it('replays an identical question intent and refuses a different one', async () => {
    const { prisma, svc } = mk();
    prisma.lms_questions.findFirst.mockResolvedValue(row());
    await expect(svc.addQuestion('u', 'q1', dto)).resolves.toMatchObject({
      id: 'qq',
    });
    prisma.lms_questions.findFirst.mockResolvedValue(row({ prompt: 'other' }));
    await expect(svc.addQuestion('u', 'q1', dto)).rejects.toMatchObject({
      status: 409,
    });
    expect(prisma.lms_questions.create).not.toHaveBeenCalled();
    expect(prisma.lms_questions.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: 't',
      organization_id: 'o',
      intent_id: 'i',
    });
  });

  it('converges on the race winner, or rethrows when none is visible', async () => {
    const { prisma, svc } = mk();
    prisma.lms_questions.create.mockRejectedValue(unique());
    prisma.lms_questions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row());
    await expect(svc.addQuestion('u', 'q1', dto)).resolves.toMatchObject({
      id: 'qq',
    });
    prisma.lms_questions.findFirst.mockResolvedValue(null);
    await expect(svc.addQuestion('u', 'q1', dto)).rejects.toBeInstanceOf(
      Prisma.PrismaClientKnownRequestError,
    );
  });

  it('reorder replays a version intent only for the same quiz', async () => {
    const { prisma, svc } = mk();
    (versionHelper.versionView as jest.Mock).mockReturnValue({ v: 1 });
    prisma.lms_quiz_versions.findFirst.mockResolvedValue({ quiz_id: 'q1' });
    expect(await svc.reorder('u', 'q1', { intent_id: 'i' } as never)).toEqual({
      status: 'DRAFT',
      version: { v: 1 },
    });
    expect(prisma.lms_quiz_versions.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: 't',
      organization_id: 'o',
      intent_id: 'i',
    });
    prisma.lms_quiz_versions.findFirst.mockResolvedValue({ quiz_id: 'other' });
    await expect(
      svc.reorder('u', 'q1', { intent_id: 'i' } as never),
    ).rejects.toMatchObject({ status: 409 });
  });
});
