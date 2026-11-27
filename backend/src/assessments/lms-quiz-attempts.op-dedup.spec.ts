import { HEADERS_METADATA } from '@nestjs/common/constants';
import { LmsQuizAttemptsController } from './lms-quiz-attempts.controller';

// OP-DEDUP-QUIZ: PUT /lms/attempts/:id/answers/:questionId and GET
// /lms/attempts/:id were bound by both the feature 71 attempts controller
// (served) and the feature 70 journey controller (in openapi.json). Feature 71
// owns them (DC-1; feature 71 delegates only publication and submission to
// feature 70). The survivor keeps the removed handler's route refusals.

const ATTEMPT = '11111111-1111-4111-8111-111111111111';
const QUESTION = '22222222-2222-4222-8222-222222222222';

function harness() {
  const attempts = {
    saveAnswer: jest.fn(async () => ({})),
    getAttempt: jest.fn(async () => ({})),
  };
  return {
    attempts,
    controller: new LmsQuizAttemptsController(attempts as never),
  };
}

describe('OP-DEDUP-QUIZ surviving feature 71 attempt routes keep the feature 70 refusals', () => {
  it('refuses an answer save without an Idempotency-Key before any service call', () => {
    const { attempts, controller } = harness();
    expect(() =>
      controller.save(
        ATTEMPT,
        QUESTION,
        {} as never,
        { user: { sub: 'u', tenant_id: 't' } } as never,
      ),
    ).toThrow('Idempotency-Key header is required');
    expect(attempts.saveAnswer).not.toHaveBeenCalled();
  });

  it('refuses an answer save or attempt read for a caller with no tenant', () => {
    const { attempts, controller } = harness();
    const noTenant = { user: { sub: 'u' } } as never;
    expect(() =>
      controller.save(
        ATTEMPT,
        QUESTION,
        {} as never,
        noTenant,
        'valid-key-0001',
      ),
    ).toThrow();
    expect(() => controller.get(ATTEMPT, noTenant)).toThrow();
    expect(attempts.saveAnswer).not.toHaveBeenCalled();
    expect(attempts.getAttempt).not.toHaveBeenCalled();
  });

  it('applies the stricter 60/min save limit and keeps the private no-store read', () => {
    const save = LmsQuizAttemptsController.prototype.save;
    expect(Reflect.getMetadata('THROTTLER:LIMITlong', save)).toBe(60);
    expect(
      Reflect.getMetadata(
        HEADERS_METADATA,
        LmsQuizAttemptsController.prototype.get,
      ),
    ).toContainEqual({
      name: 'Cache-Control',
      value: 'private, no-store',
    });
  });

  it('admits a keyed, tenant-bound save', async () => {
    const { attempts, controller } = harness();
    await controller.save(
      ATTEMPT,
      QUESTION,
      {} as never,
      { user: { sub: 'u', tenant_id: 't' } } as never,
      'valid-key-0001',
    );
    expect(attempts.saveAnswer).toHaveBeenCalledWith(
      'u',
      ATTEMPT,
      QUESTION,
      {},
    );
  });
});

import { loadOwnAttempt } from './lms-quiz-attempt.helper';

describe('OP-DEDUP-FU-QUIZ-SCOPE feature 71 save/read predicate tenant and school themselves', () => {
  it('loads the attempt only within the learner tenant, school and student', async () => {
    const findFirst = jest.fn().mockResolvedValue({ id: 'a1' });
    const learner = {
      tenantId: 'tn',
      organizationId: 'org',
      userId: 'u',
      studentId: 'st',
    };
    await loadOwnAttempt(
      { lms_quiz_attempts: { findFirst } } as any,
      learner,
      'a1',
    );
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: 'a1',
        tenant_id: 'tn',
        organization_id: 'org',
        student_id: 'st',
      },
    });
  });

  it('answers ATTEMPT_NOT_FOUND outside that scope', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const learner = {
      tenantId: 'tn',
      organizationId: 'org',
      userId: 'u',
      studentId: 'st',
    };
    await expect(
      loadOwnAttempt(
        { lms_quiz_attempts: { findFirst } } as any,
        learner,
        'a1',
      ),
    ).rejects.toMatchObject({
      code: expect.stringMatching(/ATTEMPT_NOT_FOUND|ATTEMPT\.NOT_FOUND/),
    });
  });
});
