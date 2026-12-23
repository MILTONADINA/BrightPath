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
        attempt_id: draft.body.attempt_id,
      });
    expect(submitted.status).toBeLessThan(300);
    await http()
      .post(`${base}/attempts/${draft.body.attempt_id}/withdraw`)
      .set('Idempotency-Key', 'own-3')
      .send({ intent_id: intent(3), reason: 'wrong file' })
      .expect(200);
    expect(world.tables.lms_assignment_attempts.rows[0]).toMatchObject({
      state: 'withdrawn',
    });
  });
});
