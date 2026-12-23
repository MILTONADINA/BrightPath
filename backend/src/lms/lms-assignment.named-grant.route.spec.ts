/**
 * Feature 65 FR-008 / AS-AM8: publish, extension and lateness are held by a
 * named grant at the school of the assignment. The real LmsModule, guard,
 * adapter, reader and service run; only the database and sign-in are replaced.
 */
import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ASSIGNMENT,
  bootLmsRoutes,
  intent,
  lmsWorld,
  namedGrant,
  REFUSED_AT_THE_ROLE_GATE,
  refusals,
  ROLE_REFUSED,
  SIBLING,
  staffGrant,
  TEACHER,
} from './lms-named-grant.spec-helper';

const EXTEND = 'lms.assignment.extend';

describe('LMS assignment capabilities by named school grant (FR-008)', () => {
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

  const extend = () =>
    request(app.getHttpServer())
      .post(`/lms/assignments/${ASSIGNMENT}/extensions`)
      .set('Idempotency-Key', 'extend-1')
      .send({
        intent_id: intent(1),
        base_version: 2,
        kind: 'extension',
        reason: 'power outage on the due day',
        due_local: '2026-11-22T14:00',
      });

  it('OWNER-GRANT-001 FR-008 AS-AM8: a named grant at the assignment school records an extension', async () => {
    const world = lmsWorld([staffGrant(), namedGrant(EXTEND)]);
    const before = world.tables.lms_assignment_policy_versions.rows.length;
    app = await bootLmsRoutes(world.prisma, { sub: TEACHER });
    const res = await extend();
    expect([res.status, res.body.code]).toEqual([200, undefined]);
    expect(world.tables.lms_assignment_policy_versions.rows).toHaveLength(
      before + 1,
    );
  });

  it.each(refusals(EXTEND))(
    'OWNER-GRANT-001 FR-008 AS-AM8: %s is refused with no effect',
    async (_name, { grants, revocations, signed }) => {
      const world = lmsWorld(grants, revocations);
      const before = world.tables.lms_assignment_policy_versions.rows.length;
      app = await bootLmsRoutes(world.prisma, { sub: TEACHER, ...signed });
      const res = await extend();
      expect([res.status, res.body.code]).toEqual([
        403,
        REFUSED_AT_THE_ROLE_GATE.has(_name)
          ? ROLE_REFUSED
          : ErrorCode.LMS_CAPABILITY_DENIED,
      ]);
      expect(world.tables.lms_assignment_policy_versions.rows).toHaveLength(
        before,
      );
    },
  );

  it('OWNER-GRANT-001 FR-008: a grant at this school does not act on an assignment of the sibling school', async () => {
    const world = lmsWorld([staffGrant(), namedGrant(EXTEND)]);
    world.tables.lms_assignments.rows[0].organization_id = SIBLING;
    app = await bootLmsRoutes(world.prisma, { sub: TEACHER });
    const res = await extend();
    expect([res.status, res.body.code]).toEqual([403, ROLE_REFUSED]);
  });

  it('OWNER-GRANT-001 FR-008: the lateness read is admitted by its own named grant', async () => {
    const world = lmsWorld([
      staffGrant(),
      namedGrant('lms.assignment.lateness.read'),
    ]);
    app = await bootLmsRoutes(world.prisma, { sub: TEACHER });
    const res = await request(app.getHttpServer()).get(
      `/lms/assignments/${ASSIGNMENT}/lateness`,
    );
    expect([res.status, res.body.code]).toEqual([200, undefined]);
  });
});
