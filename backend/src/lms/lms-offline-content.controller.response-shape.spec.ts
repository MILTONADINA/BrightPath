import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  OFFLINE_QUIZ_PROOF_KINDS,
} from '../common/graph-lms-offline-experience-policy-helper';
import { LmsOfflineContentController } from './lms-offline-content.controller';
import {
  LmsOfflineQuizService,
  noOfflineQuizSource,
} from './lms-offline-quiz.service';

/**
 * INV-CONTRACT-023: the offline quiz package route publishes no 2xx, because
 * in this build its only answers are refusals. The module binds
 * `LMS_OFFLINE_QUIZ_SOURCE` to `noOfflineQuizSource`, so even with every
 * profile proof recorded the real service refuses with the typed 409.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const QUIZ = '88888888-8888-4888-8888-888888888888';

function controllerWith(profile = FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE) {
  const prisma = {
    lms_offline_quiz_proofs: {
      findMany: jest.fn(() =>
        Promise.resolve(
          profile.offlineQuizProofKinds.map((proof_kind) => ({ proof_kind })),
        ),
      ),
    },
  };
  const quizzes = new LmsOfflineQuizService(
    prisma as never,
    { log: jest.fn() } as never,
    { has: jest.fn(() => Promise.resolve(true)) } as never,
    profile,
    noOfflineQuizSource,
  );
  return new LmsOfflineContentController(quizzes, {} as never);
}

async function answer(controller: LmsOfflineContentController) {
  try {
    return await controller.offlinePackage(
      QUIZ,
      { organization_id: SCHOOL } as never,
      { user: { sub: ACTOR, tenant_id: TENANT } } as never,
    );
  } catch (error) {
    return error;
  }
}

describe('INV-CONTRACT-023 offline quiz package publishes only its refusals', () => {
  it.each([
    [
      'the first-school profile (no proofs)',
      FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
    ],
    [
      'a profile with every proof recorded',
      {
        ...FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
        id: 'SHAPE_PROFILE',
        offlineQuizProofKinds: [...OFFLINE_QUIZ_PROOF_KINDS],
      },
    ],
  ])('offlinePackage under %s answers the typed 409', async (_l, profile) => {
    const refusal = await answer(controllerWith(profile));
    expect(refusal).toBeInstanceOf(DomainException);
    expect((refusal as DomainException).code).toBe(
      ErrorCode.LMS_OFFLINE_QUIZ_UNAVAILABLE,
    );
    expect((refusal as DomainException).getStatus()).toBe(409);
  });

  it('offlinePackage documents no 2xx, only the 409 and 404 it can answer', () => {
    const statuses = Object.keys(
      (Reflect.getMetadata(
        'swagger/apiResponse',
        LmsOfflineContentController.prototype.offlinePackage,
      ) ?? {}) as Record<string, unknown>,
    );
    expect(statuses.filter((status) => /^2\d\d$/.test(status))).toEqual([]);
    expect(statuses.sort()).toEqual(['404', '409']);
  });
});
