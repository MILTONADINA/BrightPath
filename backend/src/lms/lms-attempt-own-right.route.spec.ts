/**
 * Feature 65 FR-009: creating and withdrawing one's own attempt is the
 * learner's own right. NOT_PROVEN: no learner account exists in this release
 * (ledger BM-151), so no learner can be admitted through the role gate without
 * a label written by hand. These cases assert what is true today.
 */
import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { OwnActNotImpersonatedGuard } from './request-school-capability.helper';
import { LmsSubmissionsController } from './lms-submissions.controller';
import {
  ASSIGNMENT,
  bootLmsRoutes,
  intent,
  lmsWorld,
} from './lms-named-grant.spec-helper';

describe('LMS attempts, the learner own right (FR-009)', () => {
  let app: INestApplication;
  beforeEach(() => {
    jest.useFakeTimers({
      now: new Date('2026-11-20T10:30:00Z'),
      doNotFake: [
        'nextTick',
        'setImmediate',
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
        'performance',
      ],
    });
  });
  afterEach(async () => {
    await app.close();
    jest.useRealTimers();
  });

  const base = `/lms/assignments/${ASSIGNMENT}`;
  const attempt = '00000000-0000-4000-8000-00000000a77e';
  /** Create, submit and withdraw, each with nothing to lose if it got through. */
  const ownActs = () => {
    const http = () => request(app.getHttpServer());
    return Promise.all([
      http()
        .post(`${base}/attempts`)
        .set('Idempotency-Key', 'own-1')
        .send({ intent_id: intent(1), text: 'first' }),
      http()
        .post(`${base}/submit`)
        .set('Idempotency-Key', 'own-2')
        .send({ intent_id: intent(2), text: 'final' }),
      http()
        .post(`${base}/attempts/${attempt}/withdraw`)
        .set('Idempotency-Key', 'own-3')
        .send({ intent_id: intent(3), reason: 'wrong file' }),
    ]).then((responses) => responses.map((response) => response.status));
  };

  it('OWNER-GRANT-001 FR-009 NOT_PROVEN (no learner account in this release, ledger BM-151): a learner holding no STUDENT label is refused create, submit and withdraw', async () => {
    const world = lmsWorld();
    app = await bootLmsRoutes(world.prisma, { sub: 'u-student' });
    await expect(ownActs()).resolves.toEqual([403, 403, 403]);
    expect(world.tables.lms_assignment_attempts.rows).toHaveLength(0);
  });

  it('OWNER-GRANT-001 FR-009 NOT_PROVEN (no learner account in this release, ledger BM-151): a support session of that learner is refused the same three', async () => {
    const world = lmsWorld();
    app = await bootLmsRoutes(world.prisma, {
      sub: 'u-student',
      actorSub: 'support-1',
    });
    await expect(ownActs()).resolves.toEqual([403, 403, 403]);
    expect(world.tables.lms_assignment_attempts.rows).toHaveLength(0);
  });
});

describe("the learner's own acts and support sessions (BM-053)", () => {
  const context = (user: object) =>
    ({
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    }) as unknown as ExecutionContext;

  it('the own-act guard refuses a support session and passes the person', () => {
    const guard = new OwnActNotImpersonatedGuard();
    expect(guard.canActivate(context({ sub: 'u-student' }))).toBe(true);
    expect(() =>
      guard.canActivate(context({ sub: 'u-student', actorSub: 'support-1' })),
    ).toThrow(ForbiddenException);
  });

  it('create, submit and withdraw carry that guard', () => {
    for (const handler of [
      LmsSubmissionsController.prototype.createAttempt,
      LmsSubmissionsController.prototype.submit,
      LmsSubmissionsController.prototype.withdraw,
    ])
      expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toContain(
        OwnActNotImpersonatedGuard,
      );
  });
});
