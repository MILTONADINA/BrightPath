import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE,
  OFFLINE_QUIZ_PROOF_KINDS,
} from '../common/graph-lms-offline-experience-policy-helper';
import { LmsOfflineContentController } from './lms-offline-content.controller';
import { recordedProofs } from './governed-records/lms-governed-records.spec-helper';
import {
  LmsOfflineQuizService,
  noOfflineQuizSource,
} from './lms-offline-quiz.service';

/**
 * Feature 69:156 defines a partial success contract, even though this build's
 * only answers are refusals. The module binds
 * `LMS_OFFLINE_QUIZ_SOURCE` to `noOfflineQuizSource`, so even with every
 * profile proof recorded the real service refuses with the typed 409.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const QUIZ = '88888888-8888-4888-8888-888888888888';

function controllerWith(profile = FIRST_SCHOOL_PORTAL_V1_LMS_OFFLINE) {
  const prisma = {
    lms_governed_records: recordedProofs(profile.offlineQuizProofKinds),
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

describe('INV-CONTRACT-023 offline quiz package contract and current refusals', () => {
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

  it('offlinePackage publishes exactly the feature 69 partial manifest and keeps its 409 and 404', () => {
    const responses = Reflect.getMetadata(
      'swagger/apiResponse',
      LmsOfflineContentController.prototype.offlinePackage,
    ) as Record<string, { type?: new () => object }>;
    const statuses = Object.keys(responses);
    expect(statuses.filter((status) => /^2\d\d$/.test(status))).toEqual([
      '200',
    ]);
    expect(statuses.sort()).toEqual(['200', '404', '409']);
    const type = responses['200'].type;
    expect(type).toBeDefined();
    if (!type) throw new Error('missing offline package success DTO');
    const keys: string[] = Reflect.getMetadata(
      'swagger/apiModelPropertiesArray',
      type.prototype,
    );
    expect(keys).toEqual([':manifest']);
    const manifest = Reflect.getMetadata(
      'swagger/apiModelProperties',
      type.prototype,
      'manifest',
    ) as { properties?: Record<string, object>; required?: string[] };
    expect(Object.keys(manifest.properties ?? {})).toEqual([
      'version',
      'hashes',
      'expiry',
    ]);
    expect(manifest.required).toEqual(['version', 'hashes', 'expiry']);
    for (const field of Object.values(manifest.properties ?? {})) {
      expect(field).not.toHaveProperty('type');
    }
  });
});
