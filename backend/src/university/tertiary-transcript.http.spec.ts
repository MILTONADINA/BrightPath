/**
 * J073 FR-030: the course transcript from published grades and semesters, read
 * by its learner and issued as a numbered copy by the stored grant.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  bootstrap,
  grantRow,
  LEARNER,
  LEARNER_TWO,
  OFF_A,
  OTHER_SCHOOL,
  PERSON,
  SCHOOL,
  SECOND,
  TENANT,
  type world,
} from './university-registration-grant-world.spec-helper';
import type { Row } from './university-tertiary-prisma.spec-helper';

const OTHER_TENANT = 'f0000000-0000-4000-8000-00000000000f';
const ISSUE = 'transcript.issue';

let app: INestApplication;
let w: ReturnType<typeof world>;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());
afterEach(() => app?.close());

const grade = (over: Row = {}): Row => ({
  id: 'ev-1',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  student_id: LEARNER,
  course_key: 'MTH201',
  achievement_version: 1,
  grade_state: 'published',
  passed: true,
  mark: 72.5,
  enrolment_id: 'enrolment-1',
  ...over,
});

async function start(
  session: Parameters<typeof world>[0] = { proven: true },
  user: object = {},
) {
  ({ app, w } = await bootstrap(session, user));
  const t = w.tables;
  Object.assign(t.students[0], {
    admission_number: 'U-1',
    first_name: 'Ada',
    last_name: 'Learner',
  });
  t.course_offerings[0].courses = {
    course_code: 'MTH201',
    course_name: 'Calculus',
  };
  Object.assign(t.tertiary_semester_links[0], {
    period_key: '2026-s1',
    start_date: new Date('2026-01-05'),
    end_date: new Date('2026-05-29'),
  });
  t.tertiary_achievement_evidence = [grade()];
  t.tertiary_course_enrolments = [
    {
      id: 'enrolment-1',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: LEARNER,
      offering_id: OFF_A,
    },
  ];
  t.tertiary_transcript_copies = [];
  t.security_audit_log = [];
}

const holder = (over: Row = {}) =>
  grantRow({ id: 'grant-t', operations: [ISSUE], ...over });
const read = (learner = LEARNER) =>
  request(app.getHttpServer()).get(`/university/transcripts/${learner}`);
const issue = (intent = 'copy-1', learner = LEARNER) =>
  request(app.getHttpServer())
    .post(`/university/transcripts/${learner}/copies`)
    .send({ intent_id: intent });
const copies = () => w.tables.tertiary_transcript_copies.length;
const revoke = () =>
  w.revocations.rows.push({ tenant_id: TENANT, grant_id: 'grant-t' });

describe('J073 course transcript', () => {
  it('lists published grades of published semesters', async () => {
    await start();
    w.grants.rows.push(holder());
    const response = await read().expect(200);
    expect(response.body.lines).toEqual([
      {
        course_code: 'MTH201',
        course_name: 'Calculus',
        period_key: '2026-s1',
        period_start: '2026-01-05',
        period_end: '2026-05-29',
        mark: '72.50',
        passed: true,
      },
    ]);
  });

  it('a correction replaces the line; an unpublished semester adds none', async () => {
    await start();
    w.grants.rows.push(holder());
    w.tables.tertiary_achievement_evidence.push(
      grade({ id: 'ev-2', achievement_version: 2, mark: 30, passed: false }),
    );
    const corrected = await read().expect(200);
    expect(corrected.body.lines).toMatchObject([
      { mark: '30.00', passed: false },
    ]);
    w.tables.tertiary_semester_links.length = 0;
    const hidden = await read().expect(200);
    expect(hidden.body.lines).toEqual([]);
    await issue().expect(422);
    expect(copies()).toBe(0);
  });

  it('a learner reads their own, and no other', async () => {
    await start({ proven: true, roles: ['student'] });
    w.tables.students[0].profile_id = PERSON;
    const response = await request(app.getHttpServer())
      .get('/university/transcripts/own')
      .expect(200);
    expect(response.body.student_id).toBe(LEARNER);
    await read(LEARNER_TWO).expect(403);
    await read().expect(403);
    await issue().expect(403);
    expect(copies()).toBe(0);
  });

  it('an unlinked account has no own transcript', async () => {
    await start({ proven: true, roles: ['student'] });
    await request(app.getHttpServer())
      .get('/university/transcripts/own')
      .expect(404);
  });

  it('the grant holder issues numbered copies that stay as issued', async () => {
    await start();
    w.grants.rows.push(holder());
    const first = await issue().expect(200);
    expect(first.body.copy_number).toBe(1);
    w.tables.tertiary_achievement_evidence.push(
      grade({ id: 'ev-2', achievement_version: 2, mark: 30, passed: false }),
    );
    const stored = await request(app.getHttpServer())
      .get(`/university/transcripts/copies/${first.body.id}`)
      .expect(200);
    expect(stored.body.content).toEqual(first.body.content);
    const again = await issue().expect(200);
    expect(again.body.content).toEqual(first.body.content);
    const second = await issue('copy-2').expect(200);
    expect(second.body.copy_number).toBe(2);
    expect(second.body.content.lines[0].mark).toBe('30.00');
  });

  it('nobody with the grant issues a copy of their own record', async () => {
    await start();
    w.grants.rows.push(holder());
    w.tables.students[0].profile_id = PERSON;
    await issue().expect(403);
    expect(copies()).toBe(0);
  });

  it.each(['admin', 'registrar'])(
    'the %s label with no grant reads and issues nothing',
    async (role) => {
      await start({ proven: true, roles: [role] });
      await read().expect(403);
      await issue().expect(403);
      expect(copies()).toBe(0);
    },
  );

  it.each([
    ['another school', { organization_id: OTHER_SCHOOL }],
    ['another tenant', { tenant_id: OTHER_TENANT }],
  ])('a grant of %s admits nobody here', async (_name, over) => {
    await start();
    w.grants.rows.push(holder(over));
    const response = await issue();
    expect([403, 404]).toContain(response.status);
    expect(copies()).toBe(0);
  });

  it('refuses a support session, and asks for step-up', async () => {
    await start({ proven: true }, { actorSub: SECOND });
    w.grants.rows.push(holder());
    await issue().expect(403);
    await app.close();
    await start({ proven: false });
    w.grants.rows.push(holder());
    const response = await issue().expect(403);
    expect(JSON.stringify(response.body)).toContain('STEP_UP');
    expect(copies()).toBe(0);
  });

  it('a grant ended while the lock is waited for writes no copy', async () => {
    await start();
    w.grants.rows.push(holder());
    w.live.onLock = revoke;
    await issue().expect(403);
    expect(copies()).toBe(0);
  });

  it('refuses another holder with the same intent', async () => {
    await start();
    w.grants.rows.push(holder(), holder({ id: 'g2', principal_id: SECOND }));
    await issue().expect(200);
    w.actor = SECOND;
    await issue().expect(409);
    expect(copies()).toBe(1);
  });

  it('nobody issues their own copy', async () => {
    await start();
    w.grants.rows.push(holder());
    w.tables.students[0].profile_id = PERSON;
    await issue().expect(403);
    expect(copies()).toBe(0);
  });
});
