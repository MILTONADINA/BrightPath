/**
 * Feature 65 FR-009 (PROVISIONAL): creating and withdrawing an attempt keep
 * their exact capability, which nothing holds, so both refuse every caller.
 * A ROLE-LABEL case, not admission: the learner holds a STUDENT role row, and
 * every guard, capability guard and service is real.
 */
import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import {
  ForbiddenException,
  INestApplication,
  type ExecutionContext,
} from '@nestjs/common';
import request from 'supertest';
import { isSchoolCapability } from '../auth/role-grants/school-capability.catalogue';
import { LMS_ASSIGNMENT_MODEL_CAPABILITIES as CAP } from '../common/capabilities/lms-assignment-model.capabilities';
import {
  ASSIGNMENT,
  bootLmsRoutes,
  intent,
  lmsWorld,
  SCHOOL,
  TENANT,
} from './lms-named-grant.spec-helper';
import { LmsSubmissionsController } from './lms-submissions.controller';
import { OwnActNotImpersonatedGuard } from './request-school-capability.helper';

describe('LMS attempt create and withdraw stay capability gated (FR-009)', () => {
  let app: INestApplication | undefined;
  const base = `/lms/assignments/${ASSIGNMENT}`;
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
    await app?.close();
    app = undefined;
    jest.useRealTimers();
  });

  it('OWNER-GRANT-001 FR-009 AS-AM9: no school capability names either act', () => {
    expect(isSchoolCapability(CAP.ATTEMPT_CREATE)).toBe(false);
    expect(isSchoolCapability(CAP.ATTEMPT_WITHDRAW)).toBe(false);
  });

  it('OWNER-GRANT-001 FR-009 AS-AM9: a learner who can submit is refused create and withdraw', async () => {
    const world = lmsWorld();
    // The STUDENT role row lets the real role gate admit the learner, so the
    // capability guard is what refuses.
    const server = await bootLmsRoutes(world.prisma, { sub: 'u-student' }, [
      { role: 'STUDENT', tenant_id: TENANT, organization_id: SCHOOL },
    ]);
    app = server;
    const http = () => request(server.getHttpServer());
    const attempts = world.tables.lms_assignment_attempts.rows;

    const created = await http()
      .post(`${base}/attempts`)
      .set('Idempotency-Key', 'own-1')
      .send({ intent_id: intent(1), text: 'first' });
    expect([created.status, created.body.code]).toEqual([
      403,
      'LMS_CAPABILITY_DENIED',
    ]);
    expect(attempts).toHaveLength(0);

    const submitted = await http()
      .post(`${base}/submit`)
      .set('Idempotency-Key', 'own-2')
      .send({ intent_id: intent(2), text: 'final' });
    expect(submitted.status).toBe(201);

    const withdrawn = await http()
      .post(`${base}/attempts/${String(attempts[0].id)}/withdraw`)
      .set('Idempotency-Key', 'own-3')
      .send({ intent_id: intent(3), reason: 'wrong file' });
    expect([withdrawn.status, withdrawn.body.code]).toEqual([
      403,
      'LMS_CAPABILITY_DENIED',
    ]);
    expect(attempts[0]).not.toMatchObject({ state: 'withdrawn' });
  });

  it('OWNER-GRANT-001 BM-053: an impersonated session does not submit a learner attempt', async () => {
    const world = lmsWorld();
    app = await bootLmsRoutes(world.prisma, {
      sub: 'u-student',
      actorSub: 'support-1',
    });
    const refused = await request(app.getHttpServer())
      .post(`${base}/submit`)
      .set('Idempotency-Key', 'sup-1')
      .send({ intent_id: intent(1), text: 'not theirs' });
    expect(refused.status).toBe(403);
    expect(world.tables.lms_assignment_attempts.rows).toHaveLength(0);
  });
});

describe('LMS attempts, the learner own right (FR-009)', () => {
  let app: INestApplication;
  const base = `/lms/assignments/${ASSIGNMENT}`;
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
