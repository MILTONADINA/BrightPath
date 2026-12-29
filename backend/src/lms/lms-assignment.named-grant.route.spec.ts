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
  refusals,
  SIBLING,
  staffGrant,
  TEACHER,
  TENANT,
  denialsDuring,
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
        ErrorCode.LMS_CAPABILITY_DENIED,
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
    expect([res.status, res.body.code]).toEqual([
      403,
      ErrorCode.LMS_CAPABILITY_DENIED,
    ]);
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

/**
 * The capability guard runs before body validation, so an empty body still shows
 * both gates: the role gate (staff grant) and the capability check.
 */
describe('LMS assignment staff routes on a staff role grant (FR-073)', () => {
  let app: INestApplication;
  afterEach(() => app.close());

  const base = `/lms/assignments/${ASSIGNMENT}`;
  const fact = 'b0000000-0000-4000-8000-00000000fac7';

  it.each([
    ['lms.assignment.publish', `${base}/publish`],
    ['lms.assignment.lateness.decide', `${base}/lateness/${fact}/consequence`],
  ])(
    'FR-073 AS-R9-AC1: %s admits its named holder and refuses without it',
    async (capability, path) => {
      app = await bootLmsRoutes(
        lmsWorld([staffGrant(), namedGrant(capability)]).prisma,
        { sub: TEACHER },
      );
      const held = await request(app.getHttpServer())
        .post(path)
        .set('Idempotency-Key', 'held-1')
        .send({});
      expect(held.status).not.toBe(403);
      await app.close();
      app = await bootLmsRoutes(lmsWorld([staffGrant()]).prisma, {
        sub: TEACHER,
      });
      const bare = await request(app.getHttpServer())
        .post(path)
        .set('Idempotency-Key', 'bare-1')
        .send({});
      expect([bare.status, bare.body.code]).toEqual([
        403,
        ErrorCode.LMS_CAPABILITY_DENIED,
      ]);
    },
  );
});

/**
 * Feature 06 and FR-073: whoever the role gate and the staff grant do not admit
 * gets the route's own refusal, so no answer tells whether a record exists.
 */
describe('LMS assignment staff routes answer every outsider alike', () => {
  let app: INestApplication;
  afterEach(() => app.close());

  const unknown = 'c0000000-0000-4000-8000-00000000dead';
  const fact = 'b0000000-0000-4000-8000-00000000fac7';
  const siblingLabel = {
    role: 'teacher',
    tenant_id: TENANT,
    organization_id: SIBLING,
  };
  const siblingGrant = () => staffGrant({ organization_id: SIBLING });

  it.each([
    ['post', 'publish'],
    ['post', 'extensions'],
    ['get', 'lateness'],
    ['post', `lateness/${fact}/consequence`],
  ] as ['get' | 'post', string][])(
    '%s %s: one body for a sibling label, a sibling grant and an unknown record',
    async (method, path) => {
      const answer = async (
        grants: Parameters<typeof lmsWorld>[0],
        labels: Record<string, unknown>[],
        assignment: string,
      ) => {
        app = await bootLmsRoutes(
          lmsWorld(grants).prisma,
          { sub: TEACHER },
          labels,
        );
        const res = await request(app.getHttpServer())
          [method](`/lms/assignments/${assignment}/${path}`)
          .set('Idempotency-Key', 'alike-key-1')
          .send(method === 'get' ? undefined : {});
        await app.close();
        return [res.status, res.body as unknown];
      };
      const label = await answer([], [siblingLabel], ASSIGNMENT);
      expect(label[0]).toBe(403);
      await expect(
        denialsDuring(() => answer([siblingGrant()], [], ASSIGNMENT)),
      ).resolves.toEqual({ result: label, denials: 1 });
      await expect(
        denialsDuring(() => answer([siblingGrant()], [], unknown)),
      ).resolves.toEqual({ result: label, denials: 1 });
    },
  );
});
