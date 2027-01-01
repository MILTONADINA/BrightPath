/**
 * G2.5 boundary proofs for the five practice sign-up routes. Each is public:
 * its only authority is the server-issued pre-school custody cookie with its
 * CSRF value (bootstrap, which issues it, requires that none is held). The
 * statements the database is asked to run are recorded, so an ordinary tenant
 * write would show.
 */
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import {
  bffFixture,
  origin,
  sessionRow,
} from '../signup-integration/signup-integration.spec-helper';
import { SignupPersonBffController } from '../signup-integration/signup-person-bff.controller';
import { SIGNUP_PERSON_BFF_RUNTIME } from '../signup-integration/signup-person-bff.runtime';

const headers = {
  Origin: origin,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};
const person = { email: 'founder@example.test', password: 'test-password-1!' };
const school = {
  name: 'Founders School',
  country_code: 'KE',
  institution_type: 'PRIMARY',
  topology: 'standalone',
  expected_student_count: 80,
  password: 'test-password-1!',
};

describe('G2.5 the public practice sign-up routes act only on their own custody', () => {
  const f = bffFixture();
  let app: INestApplication;
  const server = () => request(app.getHttpServer());
  const own = () => ({
    ...headers,
    Cookie: `__Host-bp_session=${f.handle}`,
    'X-BP-CSRF': f.policy.csrfToken(f.handle),
  });
  /** Every table a recorded statement names. */
  const tablesNamed = () =>
    f.query.mock.calls.flatMap((call) =>
      [...(call[0] as string[]).join('?').matchAll(/public\.(\w+)/g)].map(
        (match) => match[1],
      ),
    );
  const noEffect = () => {
    expect(f.person.register).not.toHaveBeenCalled();
    expect(f.person.confirm).not.toHaveBeenCalled();
    expect(f.openSchool.open).not.toHaveBeenCalled();
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [SignupPersonBffController],
      providers: [{ provide: SIGNUP_PERSON_BFF_RUNTIME, useValue: f.runtime }],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });
  afterAll(() => app.close());
  beforeEach(() => {
    f.query.mockReset().mockResolvedValue([]);
    f.person.register.mockClear();
    f.person.confirm.mockClear();
    f.openSchool.open.mockClear();
  });

  it('bootstrap: an anonymous caller creates only pre-school custody, and a held session, a bearer or a foreign origin writes nothing', async () => {
    for (const set of [
      own(),
      { ...headers, Authorization: 'Bearer test-token-1' },
      { ...headers, Origin: 'https://other.test' },
    ])
      await server()
        .post('/practice/signup/bootstrap')
        .set(set)
        .send({})
        .expect(403);
    expect(f.query).not.toHaveBeenCalled();
    f.query.mockResolvedValue([sessionRow()]);
    await server()
      .post('/practice/signup/bootstrap')
      .set(headers)
      .send({})
      .expect(200, { stage: 'register' });
    expect(f.query).toHaveBeenCalledTimes(1);
    expect(tablesNamed()).toEqual([
      'signup_pre_school_sessions',
      'self_signup_policies',
    ]);
    noEffect();
  });

  it('resume: no custody or a dead handle is refused and reads only the custody table', async () => {
    await server().get('/practice/signup/resume').set(headers).expect(403);
    expect(f.query).not.toHaveBeenCalled();
    await server().get('/practice/signup/resume').set(own()).expect(401);
    expect(tablesNamed()).toEqual(['signup_pre_school_sessions']);
    noEffect();
  });

  it('register: no custody, no CSRF or a dead handle reaches neither the person service nor another table', async () => {
    const { 'X-BP-CSRF': _csrf, ...withoutCsrf } = own();
    for (const set of [headers, withoutCsrf])
      await server()
        .post('/practice/signup/register')
        .set(set)
        .send(person)
        .expect(403);
    expect(f.query).not.toHaveBeenCalled();
    await server()
      .post('/practice/signup/register')
      .set(own())
      .send(person)
      .expect(409);
    expect(tablesNamed()).toEqual(['signup_pre_school_sessions']);
    noEffect();
  });

  it('confirm: a dead handle or a sign-up with no challenge is refused before the provider', async () => {
    await server()
      .post('/practice/signup/confirm')
      .set(own())
      .send({ code: '000001' })
      .expect(401);
    f.query.mockResolvedValue([sessionRow()]);
    await server()
      .post('/practice/signup/confirm')
      .set(own())
      .send({ code: '000001' })
      .expect(403);
    expect(new Set(tablesNamed())).toEqual(
      new Set(['signup_pre_school_sessions']),
    );
    noEffect();
  });

  it('school: without custody and CSRF, or naming a tenant, nothing opens', async () => {
    const { 'X-BP-CSRF': _csrf, ...withoutCsrf } = own();
    for (const set of [headers, withoutCsrf])
      await server()
        .post('/practice/signup/school')
        .set(set)
        .send(school)
        .expect(403);
    await server()
      .post('/practice/signup/school')
      .set(own())
      .send({ ...school, tenant_id: '11111111-1111-4111-8111-111111111111' })
      .expect(400);
    expect(f.query).not.toHaveBeenCalled();
    noEffect();
  });
});
