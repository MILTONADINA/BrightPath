/**
 * J071 (feature 88 FR-003/FR-005; PROVISIONAL, OQ-SCREENS-88-1): a course
 * registration is submitted and evaluated only by a holder of the named grant
 * TERTIARY_REGISTRATION_SUBMIT at the offerings' school, with a proven second
 * factor, read again in the writing transaction. A role label admits nobody.
 * The learner's own path stays excluded (LB-08). Real module and RolesGuard;
 * SupabaseGuard only says who is signed in; Prisma is an in-memory double.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { tertiaryRegistrationReplayView } from './university-registration-grant.helper';
import {
  bootstrap,
  grantRow,
  LEARNER,
  OFF_A,
  OFF_B,
  OTHER_SCHOOL,
  PERSON,
  SCHOOL,
  SECOND,
  TENANT,
  YEAR,
  type world,
} from './university-registration-grant-world.spec-helper';
import type { Row } from './university-tertiary-prisma.spec-helper';

const OTHER_TENANT = 'f0000000-0000-4000-8000-00000000000f';

let app: INestApplication;
let w: ReturnType<typeof world>;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());
afterEach(() => app?.close());

async function start(
  session: Parameters<typeof world>[0] = { proven: true },
  user: object = {},
) {
  ({ app, w } = await bootstrap(session, user));
}

const body = (over: Row = {}) => ({
  intent_id: 'intent-1',
  student_id: LEARNER,
  academic_year_id: YEAR,
  semester: 1,
  base_version: 0,
  all_or_none: true,
  offering_ids: [OFF_A, OFF_B],
  validated_versions: { catalogue: 2, achievement: 1, timetable: 2 },
  ...over,
});
const submit = (over: Row = {}) =>
  request(app.getHttpServer())
    .post('/tertiary/registrations/submit')
    .send(body(over));
const commit = () => {
  const { validated_versions: _unused, ...plain } = body();
  return request(app.getHttpServer())
    .post('/tertiary/registrations')
    .send(plain);
};
const evaluate = () => {
  const { student_id, academic_year_id, semester, offering_ids } = body();
  return request(app.getHttpServer())
    .post('/tertiary/registrations/evaluate')
    .send({ student_id, academic_year_id, semester, offering_ids });
};
const writes = () =>
  (w.tables.tertiary_registration_aggregates.length ?? 0) +
  (w.tables.tertiary_course_reservations.length ?? 0);
const revoke = () =>
  w.revocations.rows.push({ tenant_id: TENANT, grant_id: 'grant-1' });

describe('J071 course registration by the stored grant', () => {
  it('a holder with no role label evaluates, then submits', async () => {
    await start();
    w.grants.rows.push(grantRow());
    await evaluate().expect(200);
    await submit().expect(200);
    expect(w.tables.tertiary_registration_aggregates).toHaveLength(1);
    expect(w.tables.tertiary_course_reservations).toHaveLength(2);
  });

  it.each(['admin', 'registrar'])(
    'the %s label with no grant admits nobody, to either route',
    async (role) => {
      await start({ proven: true, roles: [role] });
      await evaluate().expect(403);
      await submit().expect(403);
      await commit().expect(403);
      expect(writes()).toBe(0);
    },
  );

  it.each([
    ['another school', { organization_id: OTHER_SCHOOL }],
    ['another tenant', { tenant_id: OTHER_TENANT }],
  ])('a grant of %s admits nobody here', async (_name, over) => {
    await start();
    w.grants.rows.push(grantRow(over));
    const response = await submit();
    expect([403, 404]).toContain(response.status);
    expect(writes()).toBe(0);
  });

  it('refuses a support session although the subject holds the grant', async () => {
    await start({ proven: true }, { actorSub: SECOND });
    w.grants.rows.push(grantRow());
    await submit().expect(403);
    expect(writes()).toBe(0);
  });

  it('asks for step-up when the session has no proven second factor', async () => {
    await start({ proven: false });
    w.grants.rows.push(grantRow());
    const response = await submit().expect(403);
    expect(JSON.stringify(response.body)).toContain('STEP_UP');
    expect(writes()).toBe(0);
  });

  it('fault 1: a grant revoked while the offering lock is waited for refuses with no row', async () => {
    await start();
    w.grants.rows.push(grantRow());
    w.live.onLock = revoke;
    await submit().expect(403);
    expect(writes()).toBe(0);
  });

  it('fault 1: a second factor that ran out during the wait refuses, and the same intent works after step-up', async () => {
    await start();
    w.grants.rows.push(grantRow());
    w.live.onLock = () => {
      w.live.proven = false;
    };
    const response = await submit().expect(403);
    expect(JSON.stringify(response.body)).toContain('STEP_UP');
    expect(writes()).toBe(0);
    w.live.onLock = () => {};
    w.live.proven = true;
    await submit().expect(200);
  });

  it('fault 2: a stored answer is not replayed after the grant ended', async () => {
    await start();
    w.grants.rows.push(grantRow());
    const first = await submit().expect(200);
    revoke();
    await submit().expect(403);
    const view = tertiaryRegistrationReplayView(
      w.prisma as never,
      TENANT,
      first.body,
      {
        user: { sub: PERSON, tenant_id: TENANT, sessionId: 'session-1' },
      } as never,
    );
    await expect(view).rejects.toMatchObject({ status: 403 });
  });

  it('fault 3: a predicate refusal is marked as having had no effect', async () => {
    await start();
    w.grants.rows.push(grantRow());
    w.tables.tertiary_achievement_evidence.length = 0;
    const { UniversityRegistrationSubmitService } =
      await import('./university-registration-submit.service');
    const refused = app.get(UniversityRegistrationSubmitService).submit(
      {
        tenantId: TENANT,
        userId: PERSON,
        sessionId: 'session-1',
        roleRows: [
          { role: 'school_capability_holder', organization_id: SCHOOL },
        ],
        organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
      },
      body({
        validated_versions: { catalogue: 2, achievement: 0, timetable: 2 },
      }) as never,
    );
    await expect(refused).rejects.toMatchObject({ provenNoEffect: true });
    expect(writes()).toBe(0);
  });

  it('the plain commit admits the grant holder, and never for their own record', async () => {
    await start();
    w.grants.rows.push(grantRow());
    w.tables.students[0].profile_id = PERSON;
    await commit().expect(403);
    expect(writes()).toBe(0);
    w.tables.students[0].profile_id = null;
    await commit().expect(200);
    expect(w.tables.tertiary_registration_aggregates).toHaveLength(1);
  });

  it('the plain commit reads the grant again after the offering lock', async () => {
    await start();
    w.grants.rows.push(grantRow());
    w.live.onLock = revoke;
    await commit().expect(403);
    expect(writes()).toBe(0);
  });

  it.each([SCHOOL, OTHER_SCHOOL])(
    'a holder at two schools registers only under the offering school (%s revoked)',
    async (revoked) => {
      await start();
      w.grants.rows.push(
        grantRow(),
        grantRow({ id: 'grant-9', organization_id: OTHER_SCHOOL }),
        grantRow({
          id: 'staff-other',
          organization_id: OTHER_SCHOOL,
          role: 'teacher',
          operations: [],
        }),
      );
      w.revocations.rows.push({
        tenant_id: TENANT,
        grant_id: revoked === SCHOOL ? 'grant-1' : 'grant-9',
      });
      await submit().expect(revoked === SCHOOL ? 403 : 200);
    },
  );

  it('is not admitted to a production release runtime', async () => {
    await start();
    w.grants.rows.push(grantRow());
    const marker = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const response = await submit().expect(404);
      expect(JSON.stringify(response.body)).toContain(
        'RELEASE.OPERATION.DISABLED',
      );
    } finally {
      process.env.NODE_ENV = marker;
    }
  });

  it('a holder who is the learner never submits their own registration', async () => {
    await start();
    w.grants.rows.push(grantRow());
    w.tables.students[0].profile_id = PERSON;
    const response = await submit().expect(403);
    expect(JSON.stringify(response.body)).toContain('OWN_RECORD');
    expect(writes()).toBe(0);
  });

  it('refuses another holder who sends the first person intent', async () => {
    await start();
    w.grants.rows.push(
      grantRow(),
      grantRow({ id: 'grant-2', principal_id: SECOND }),
    );
    await submit().expect(200);
    w.actor = SECOND;
    const response = await submit().expect(409);
    expect(JSON.stringify(response.body)).toContain('REGISTRATION_INTENT');
    expect(w.tables.tertiary_registration_aggregates).toHaveLength(1);
  });

  it.each(['admin', 'registrar'])(
    'AC2 plain commit: the %s label with no grant writes nothing',
    async (role) => {
      await start({ proven: true, roles: [role] });
      await commit().expect(403);
      expect(writes()).toBe(0);
    },
  );

  it('AC2 plain commit: a grant of another school writes nothing', async () => {
    await start();
    w.grants.rows.push(grantRow({ organization_id: OTHER_SCHOOL }));
    const response = await commit();
    expect([403, 404]).toContain(response.status);
    expect(writes()).toBe(0);
  });

  it('AC2 plain commit: another holder cannot reuse the first person intent', async () => {
    await start();
    w.grants.rows.push(
      grantRow(),
      grantRow({ id: 'grant-2', principal_id: SECOND }),
    );
    await commit().expect(200);
    w.actor = SECOND;
    await commit().expect(409);
    expect(w.tables.tertiary_registration_aggregates).toHaveLength(1);
  });
});
