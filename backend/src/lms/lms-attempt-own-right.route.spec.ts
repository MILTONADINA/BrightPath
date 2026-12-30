/**
 * Feature 65 FR-009 (PROVISIONAL): creating and withdrawing an attempt keep
 * their exact capability, which nothing holds, so both refuse every caller.
 * A ROLE-LABEL case, not admission: the shared helper replaces RolesGuard. The
 * capability guards and services are real.
 */
import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { isSchoolCapability } from '../auth/role-grants/school-capability.catalogue';
import { LMS_ASSIGNMENT_MODEL_CAPABILITIES as CAP } from '../common/capabilities/lms-assignment-model.capabilities';
import {
  ASSIGNMENT,
  bootLmsRoutes,
  intent,
  lmsWorld,
} from './lms-named-grant.spec-helper';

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
    const server = await bootLmsRoutes(world.prisma, { sub: 'u-student' });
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
