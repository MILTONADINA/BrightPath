/**
 * Feature 83 FR-020 (J074): the batch consent check of one class, walked over
 * HTTP by a person who holds only the stored grant `consent.class_status.read`.
 * Only authentication and the database are replaced.
 */
import { ValidationPipe, Module, type INestApplication } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  OTHER_TENANT,
  refusals,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { ConsentsModule } from './consents.module';

const CAPABILITY = 'consent.class_status.read';
const BASE = `/consents/schools/${SCHOOL}/class-check`;
const SECTION = '90000000-0000-4000-8000-000000000001';
const FOREIGN_SECTION = '90000000-0000-4000-8000-000000000002';
const YES = '50000000-0000-4000-8000-000000000001';
const REFUSED = '50000000-0000-4000-8000-000000000002';
const NEVER = '50000000-0000-4000-8000-000000000003';

/** The application-wide pipe of app-setup.ts. */
@Module({
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
  ],
})
class Validation {}

const section = (id: string, school: string): Row => ({
  id,
  tenant_id: TENANT,
  name: 'East',
  is_active: true,
  classes: { organization_id: school, name: 'Grade 4' },
});

const enrolment = (student_id: string, extra: Row = {}): Row => ({
  id: student_id,
  tenant_id: TENANT,
  student_id,
  class_section_id: SECTION,
  status: 'active',
  deleted_at: null,
  academic_years: { is_current: true },
  students: {
    organization_id: SCHOOL,
    deleted_at: null,
    first_name: 'Learner',
    middle_name: null,
    last_name: student_id.slice(-1),
    admission_number: `A${student_id.slice(-1)}`,
  },
  ...extra,
});

const consent = (
  student_id: string,
  granted: boolean,
  extra: Row = {},
): Row => ({
  id: `${student_id}:${String(granted)}:${String(extra.parent_id ?? '')}`,
  tenant_id: TENANT,
  student_id,
  consent_type: 'media',
  granted,
  notes: 'a private reason',
  students: { tenant_id: TENANT, organization_id: SCHOOL },
  ...extra,
});

const world = () =>
  grantWorld({
    class_sections: [
      section(SECTION, SCHOOL),
      section(FOREIGN_SECTION, SIBLING),
    ],
    student_enrollments: [enrolment(YES), enrolment(REFUSED), enrolment(NEVER)],
    parental_consents: [
      consent(YES, true),
      consent(REFUSED, true, { parent_id: 'a' }),
      consent(REFUSED, false, { parent_id: 'b' }),
      consent(NEVER, true, { tenant_id: OTHER_TENANT }),
    ],
  });

const body = (class_section_id: string = SECTION) => ({
  class_section_id,
  purposes: ['media', 'trip'],
});

describe('FR-020 consent check of one class (J074)', () => {
  let app: INestApplication;
  const over = async (w: GrantWorld, factor = true, user: Row = {}) => {
    // The session's second-factor row, as the snapshot reads it.
    w.db.$queryRaw = () =>
      Promise.resolve([
        {
          factor_id: factor ? 'f' : null,
          elevated_at: factor ? new Date() : null,
          principal_epoch: factor ? 0 : null,
          has_verified_factor: true,
        },
      ]);
    app = await moduleOver(w, [ConsentsModule, Validation], {
      sessionId: 's-1',
      ...user,
    });
    return request(app.getHttpServer());
  };
  const holder = () => {
    const w = world();
    w.named(CAPABILITY, { mfa_condition: 'REQUIRED' });
    return w;
  };
  afterEach(async () => {
    await app?.close();
  });

  it('answers yes or no per learner and purpose, and nothing else', async () => {
    const w = holder();
    const res = await (await over(w)).post(BASE).send(body());
    expect(res.status).toBe(200);
    expect(res.body.data.map((r: Row) => [r.student_id, r.answers])).toEqual([
      [
        YES,
        [
          { purpose: 'media', consented: true },
          { purpose: 'trip', consented: false },
        ],
      ],
      [
        REFUSED,
        [
          { purpose: 'media', consented: false },
          { purpose: 'trip', consented: false },
        ],
      ],
      [
        NEVER,
        [
          { purpose: 'media', consented: false },
          { purpose: 'trip', consented: false },
        ],
      ],
    ]);
    expect(res.body.next_cursor).toBeNull();
    expect(JSON.stringify(res.body)).not.toContain('private reason');
    expect(w.rows('audit_logs')).toEqual([]);
    expect(w.rows('user_roles')).toEqual([]);
  });

  it('fills the class and purpose pickers from the granted school only', async () => {
    const http = await over(holder());
    const classes = await http.get(`${BASE}/classes`);
    expect(classes.body.data).toEqual([{ id: SECTION, name: 'Grade 4 East' }]);
    const purposes = await http.get(`${BASE}/purposes`);
    expect(purposes.body.data).toEqual(['media']);
  });

  it('pages the learners of the class', async () => {
    const http = await over(holder());
    const first = await http.post(BASE).send({ ...body(), limit: 2 });
    expect(first.body.data).toHaveLength(2);
    const rest = await http
      .post(BASE)
      .send({ ...body(), limit: 2, cursor: first.body.next_cursor });
    expect(rest.body.data.map((r: Row) => r.student_id)).toEqual([NEVER]);
  });

  it('refuses a class of another school and an unknown class alike', async () => {
    const http = await over(holder());
    const foreign = await http.post(BASE).send(body(FOREIGN_SECTION));
    const unknown = await http
      .post(BASE)
      .send(body('90000000-0000-4000-8000-000000000099'));
    expect(foreign.status).toBe(404);
    expect(unknown.status).toBe(404);
    expect(foreign.body.message).toBe(unknown.body.message);
  });

  it.each(refusals(CAPABILITY))('refuses %s', async (_name, arrange) => {
    const w = world();
    arrange(w);
    const res = await (await over(w)).post(BASE).send(body());
    expect([403, 404]).toContain(res.status);
  });

  it('asks for the second factor before it answers', async () => {
    const res = await (await over(holder(), false)).post(BASE).send(body());
    expect(res.status).toBe(403);
    expect(JSON.stringify(res.body)).toContain('SECURITY.STEP_UP.REQUIRED');
  });

  it('refuses the holder identity in a support session', async () => {
    const http = await over(holder(), true, {
      actorSub: '30000000-0000-4000-8000-000000000009',
    });
    const res = await http.post(BASE).send(body());
    expect([403, 404]).toContain(res.status);
  });

  it('refuses the sibling school in the address', async () => {
    const http = await over(holder());
    const res = await http
      .post(`/consents/schools/${SIBLING}/class-check`)
      .send(body(FOREIGN_SECTION));
    expect(res.status).toBe(404);
  });
});
