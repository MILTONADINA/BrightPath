/**
 * J071 FR-027: a learner with a linked account evaluates, submits and
 * withdraws only their own registration. Real module and RolesGuard over an
 * in-memory Prisma.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  bootstrap,
  grantRow,
  LEARNER,
  LEARNER_TWO,
  OFF_A,
  OFF_B,
  PERSON,
  SECOND,
  YEAR,
  type world,
} from './university-registration-grant-world.spec-helper';
import type { Row } from './university-tertiary-prisma.spec-helper';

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
  ({ app, w } = await bootstrap({ roles: ['student'], ...session }, user));
  w.tables.students[0].profile_id = PERSON;
}

const body = (over: Row = {}) => ({
  intent_id: 'intent-own',
  student_id: LEARNER,
  academic_year_id: YEAR,
  semester: 1,
  base_version: 0,
  all_or_none: true,
  offering_ids: [OFF_A, OFF_B],
  validated_versions: { catalogue: 2, achievement: 1, timetable: 2 },
  ...over,
});
const post = (path: string, payload: Row) =>
  request(app.getHttpServer())
    .post(`/tertiary/my-registrations/${path}`)
    .send(payload);
const submit = (over: Row = {}) => post('submit', body(over));
const withdraw = (over: Row = {}) =>
  post('withdraw', {
    intent_id: 'intent-out',
    student_id: LEARNER,
    academic_year_id: YEAR,
    semester: 1,
    base_version: 1,
    offering_id: OFF_A,
    capacity_version: w.tables.course_offerings[0].current_enrollment ?? 0,
    ...over,
  });
const seats = () => w.tables.tertiary_course_reservations.length;

describe('J071 a learner registers themself', () => {
  it('evaluates, submits and withdraws their own registration', async () => {
    await start();
    const { student_id, academic_year_id, semester, offering_ids } = body();
    await post('evaluate', {
      student_id,
      academic_year_id,
      semester,
      offering_ids,
    }).expect(200);
    await submit().expect(200);
    expect(seats()).toBe(2);
    await withdraw().expect(200);
    expect(w.tables.tertiary_registration_transitions).toHaveLength(1);
  });

  it('refuses another learner record', async () => {
    await start();
    const response = await submit({ student_id: LEARNER_TWO }).expect(403);
    expect(JSON.stringify(response.body)).toContain('NOT_OWN_RECORD');
    expect(seats()).toBe(0);
  });

  it('refuses an account no learner record names', async () => {
    await start();
    w.tables.students[0].profile_id = null;
    await submit().expect(403);
    expect(seats()).toBe(0);
  });

  it('refuses a support session and a session without second factor', async () => {
    await start({ proven: true }, { actorSub: SECOND });
    await submit().expect(403);
    await app.close();
    await start({ proven: false });
    const response = await submit().expect(403);
    expect(JSON.stringify(response.body)).toContain('STEP_UP');
    expect(seats()).toBe(0);
  });

  it('a second factor that ran out during the lock wait refuses', async () => {
    await start();
    w.live.onLock = () => {
      w.live.proven = false;
    };
    await submit().expect(403);
    expect(seats()).toBe(0);
  });

  it('refuses a learner who also holds the registration grant', async () => {
    await start();
    w.grants.rows.push(grantRow());
    const response = await submit().expect(403);
    expect(JSON.stringify(response.body)).toContain('OWN_RECORD');
    expect(seats()).toBe(0);
  });

  it('refuses an offering that is not published', async () => {
    await start();
    w.tables.tertiary_offering_publications.length = 0;
    const response = await submit({
      validated_versions: { catalogue: 2, achievement: 1, timetable: 0 },
    }).expect(422);
    expect(JSON.stringify(response.body)).toContain('NOT_PUBLISHED');
    expect(seats()).toBe(0);
  });

  it('refuses outside the published window', async () => {
    await start();
    w.tables.tertiary_academic_period_versions[0].registration_end = new Date(
      '2020-02-01',
    );
    await submit().expect(422);
    expect(seats()).toBe(0);
  });

  it('a stored answer is not given once the account link is gone', async () => {
    await start();
    await submit().expect(200);
    w.tables.students[0].profile_id = null;
    await submit().expect(403);
  });

  it('a role label alone reaches no staff route', async () => {
    await start();
    await request(app.getHttpServer())
      .post('/tertiary/registrations/submit')
      .send(body())
      .expect(403);
    expect(w.tables.tertiary_registration_aggregates).toHaveLength(0);
  });

  it('AC2: an account link removed while the lock is waited for refuses', async () => {
    await start();
    w.live.onLock = () => {
      w.tables.students[0].profile_id = null;
    };
    await submit().expect(403);
    expect(seats()).toBe(0);
    w.live.onLock = () => {};
    w.tables.students[0].profile_id = PERSON;
    await submit().expect(200);
    w.live.onLock = () => {
      w.tables.students[0].profile_id = null;
    };
    await withdraw().expect(403);
    expect(w.tables.tertiary_registration_transitions).toHaveLength(0);
  });

  it('AC2: another account cannot send the first learner intent', async () => {
    await start();
    await submit().expect(200);
    w.actor = SECOND;
    w.tables.students[1].profile_id = SECOND;
    await submit().expect(403);
    const own = await submit({ student_id: LEARNER_TWO });
    expect(own.status).not.toBe(200);
    expect(w.tables.tertiary_registration_aggregates).toHaveLength(1);
  });
});
