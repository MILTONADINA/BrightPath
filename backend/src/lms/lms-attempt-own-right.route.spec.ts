/**
 * Feature 65 FR-009: creating and withdrawing one's own attempt is the
 * learner's own right. A learner who holds no grant of any kind does both
 * through the real routes and services; nothing about grants is stubbed.
 */
import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  ASSIGNMENT,
  bootLmsRoutes,
  intent,
  lmsWorld,
  SCHOOL,
  TENANT,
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

  it('OWNER-GRANT-001 FR-009: a learner without any grant creates, submits and withdraws their own attempt', async () => {
    const world = lmsWorld();
    app = await bootLmsRoutes(world.prisma, { sub: 'u-student' });
    const http = () => request(app.getHttpServer());
    const base = `/lms/assignments/${ASSIGNMENT}`;
    const draft = await http()
      .post(`${base}/attempts`)
      .set('Idempotency-Key', 'own-1')
      .send({ intent_id: intent(1), text: 'first' })
      .expect(201);
    const submitted = await http()
      .post(`${base}/submit`)
      .set('Idempotency-Key', 'own-2')
      .send({
        intent_id: intent(2),
        text: 'final',
        attempt_id: draft.body.attempt.id,
      });
    expect(submitted.status).toBeLessThan(300);
    // Another learner of the same school cannot withdraw it.
    world.tables.profiles.rows.push({ id: 'u-other', tenant_id: TENANT });
    world.tables.students.rows.push({
      id: 'stu-2',
      profile_id: 'u-other',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
    });
    const other = await bootLmsRoutes(world.prisma, { sub: 'u-other' });
    await request(other.getHttpServer())
      .post(`${base}/attempts/${draft.body.attempt.id}/withdraw`)
      .set('Idempotency-Key', 'other-1')
      .send({ intent_id: intent(4), reason: 'not mine' })
      .expect(404);
    await other.close();
    await http()
      .post(`${base}/attempts/${draft.body.attempt.id}/withdraw`)
      .set('Idempotency-Key', 'own-3')
      .send({ intent_id: intent(3), reason: 'wrong file' })
      .expect(200);
    expect(world.tables.lms_assignment_attempts.rows[0]).toMatchObject({
      state: 'withdrawn',
    });
  });

  it('OWNER-GRANT-001 FR-009: an impersonated session neither creates nor withdraws a learner attempt', async () => {
    const world = lmsWorld();
    const base = `/lms/assignments/${ASSIGNMENT}`;
    const support = await bootLmsRoutes(world.prisma, {
      sub: 'u-student',
      actorSub: 'support-1',
    });
    const refusedCreate = await request(support.getHttpServer())
      .post(`${base}/attempts`)
      .set('Idempotency-Key', 'sup-1')
      .send({ intent_id: intent(1), text: 'not theirs' });
    expect(refusedCreate.status).toBe(403);
    expect(world.tables.lms_assignment_attempts.rows).toHaveLength(0);
    const refusedSubmit = await request(support.getHttpServer())
      .post(`${base}/submit`)
      .set('Idempotency-Key', 'sup-0')
      .send({ intent_id: intent(0), text: 'not theirs' });
    expect(refusedSubmit.status).toBe(403);
    expect(world.tables.lms_assignment_attempts.rows).toHaveLength(0);

    app = await bootLmsRoutes(world.prisma, { sub: 'u-student' });
    const http = () => request(app.getHttpServer());
    const draft = await http()
      .post(`${base}/attempts`)
      .set('Idempotency-Key', 'own-1')
      .send({ intent_id: intent(2), text: 'first' })
      .expect(201);
    await http()
      .post(`${base}/submit`)
      .set('Idempotency-Key', 'own-2')
      .send({
        intent_id: intent(3),
        text: 'final',
        attempt_id: draft.body.attempt.id,
      });
    const refusedWithdraw = await request(support.getHttpServer())
      .post(`${base}/attempts/${draft.body.attempt.id}/withdraw`)
      .set('Idempotency-Key', 'sup-2')
      .send({ intent_id: intent(4), reason: 'not theirs' });
    expect(refusedWithdraw.status).toBe(403);
    expect(world.tables.lms_assignment_attempts.rows[0]).not.toMatchObject({
      state: 'withdrawn',
    });
    await support.close();
  });
});
