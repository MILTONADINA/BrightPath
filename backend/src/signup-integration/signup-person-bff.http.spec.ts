import {
  ValidationPipe,
  RequestMethod,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import request from 'supertest';
import {
  BadRequestException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { SchoolSignupService } from '../school-signup/school-signup.service';
import {
  schoolInput,
  SignupFake,
} from '../school-signup/school-signup.spec-helper';
import { SignupPersonBffController } from './signup-person-bff.controller';
import { SIGNUP_PERSON_BFF_RUNTIME } from './signup-person-bff.runtime';
import { SignupBffConfirmDto } from './signup-person-bff.dto';
import {
  bffFixture,
  origin,
  sessionRow,
} from './signup-integration.spec-helper';
import { challengeId } from '../auth/self-signup/signup.spec-helper';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';

const headers = {
  Origin: origin,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};
/** The exact refusal bodies a browser receives: the real global filter. */
describe('served pre-school refusals on the wire', () => {
  it.each([
    [
      503,
      'SCHOOL_TRIAL_OFFER_UNAVAILABLE',
      new ServiceUnavailableException({
        code: 'SCHOOL_TRIAL_OFFER_UNAVAILABLE',
        message: 'SCHOOL_TRIAL_OFFER_UNAVAILABLE',
      }),
    ],
    [409, 'SCHOOL_SIGNUP_DUPLICATE_SCHOOL', undefined],
    [403, 'SCHOOL_SIGNUP_OPERATOR_DECISION_REQUIRED', undefined],
  ])('keeps %s %s as the error code', async (status, code, thrown) => {
    const f = bffFixture();
    f.query.mockResolvedValue([sessionRow()]);
    if (thrown) f.runtime.openSchool = null;
    else {
      // The exact exception the school service throws for this refusal.
      const fake = new SignupFake();
      const service = new SchoolSignupService(
        fake,
        { confirmedEmail: () => Promise.resolve('a@example.test') },
        fake.trial,
        { assertPractice: () => undefined },
      );
      await service.create('founder-a', 'idem-0000', schoolInput);
      f.openSchool.open.mockImplementation(() =>
        service.create('founder-a', 'idem-0001', {
          ...schoolInput,
          name: status === 409 ? schoolInput.name : 'Another School',
        }),
      );
    }
    const module = await Test.createTestingModule({
      controllers: [SignupPersonBffController],
      providers: [{ provide: SIGNUP_PERSON_BFF_RUNTIME, useValue: f.runtime }],
    }).compile();
    const wire = module.createNestApplication();
    wire.useGlobalFilters(new HttpExceptionFilter());
    await wire.init();
    try {
      const response = await request(wire.getHttpServer())
        .post('/practice/signup/school')
        .set(headers)
        .set('Cookie', `__Host-bp_session=${f.handle}`)
        .set('X-BP-CSRF', f.policy.csrfToken(f.handle))
        .send({ ...schoolInput, password: 'test-password-1!' })
        .expect(status);
      const body = response.body as { error: { code: string } };
      expect(body.error.code).toBe(code);
    } finally {
      await wire.close();
    }
  });
});
describe('every person-registration refusal has a stable code and message', () => {
  const refusals: Array<
    [string, number, string, (f: ReturnType<typeof bffFixture>) => void]
  > = [
    [
      'custody gone',
      401,
      'SIGNUP_CUSTODY_UNAVAILABLE',
      (f) => f.query.mockResolvedValue([]),
    ],
    [
      'custody already claimed',
      409,
      'SIGNUP_CUSTODY_CHANGED',
      (f) => f.query.mockResolvedValue([]),
    ],
    [
      'weak password from the person service',
      400,
      'AUTH.PASSWORD.POLICY_REJECTED',
      (f) =>
        f.person.register.mockRejectedValue(
          new BadRequestException('AUTH.PASSWORD.POLICY_REJECTED'),
        ),
    ],
    [
      'unpublished registration policy',
      503,
      'SELF_SIGNUP_POLICY_UNAVAILABLE',
      (f) =>
        f.person.register.mockRejectedValue(
          new Error('SELF_SIGNUP_POLICY_UNAVAILABLE'),
        ),
    ],
    [
      'unclassified dependency failure',
      503,
      'SIGNUP_UNAVAILABLE',
      (f) =>
        f.person.register.mockRejectedValue(new Error('relation "x" missing')),
    ],
    [
      'refusal without a code of its own',
      401,
      'SIGNUP_REQUEST_REFUSED',
      (f) => f.person.register.mockRejectedValue(new UnauthorizedException()),
    ],
  ];
  it.each(refusals)('%s answers %s %s', async (name, status, code, arrange) => {
    const f = bffFixture();
    f.query.mockResolvedValue([sessionRow()]);
    arrange(f);
    const module = await Test.createTestingModule({
      controllers: [SignupPersonBffController],
      providers: [{ provide: SIGNUP_PERSON_BFF_RUNTIME, useValue: f.runtime }],
    }).compile();
    const wire = module.createNestApplication();
    wire.useGlobalFilters(new HttpExceptionFilter());
    await wire.init();
    try {
      const server = request(wire.getHttpServer());
      const response = await (
        name === 'custody gone'
          ? server.get('/practice/signup/resume')
          : server.post('/practice/signup/register')
      )
        .set(headers)
        .set('Cookie', `__Host-bp_session=${f.handle}`)
        .set('X-BP-CSRF', f.policy.csrfToken(f.handle))
        .send(
          name === 'custody gone'
            ? undefined
            : { email: 'founder@example.test', password: 'test-password-1!' },
        )
        .expect(status);
      const body = response.body as {
        error: { code: string; message: string };
      };
      expect(body.error.code).toBe(code);
      expect(body.error.message).toBeTruthy();
      // A dependency's own text never reaches the browser.
      expect(JSON.stringify(body)).not.toContain('missing');
    } finally {
      await wire.close();
    }
  });
});
describe('served pre-school BFF transport', () => {
  let app: INestApplication;
  const f = bffFixture();
  beforeEach(async () => {
    f.query.mockReset().mockResolvedValue([sessionRow()]);
    f.admission.assertPractice.mockClear();
    f.person.register.mockClear();
    f.person.confirm.mockClear();
    const module = await Test.createTestingModule({
      controllers: [SignupPersonBffController],
      providers: [
        { provide: SIGNUP_PERSON_BFF_RUNTIME, useValue: f.runtime },
        Reflector,
        ReleaseAdmissionGuard,
        ReleaseOperationGuard,
        ReleaseCatalogueGateService,
        {
          provide: ReleaseDisableStateService,
          useValue: {
            isDisabledFresh: () => Promise.resolve(false),
            isDisabled: () => Promise.resolve(false),
          },
        },
        {
          provide: ReleaseCatalogueAdmissionService,
          useValue: { admittedOperationIds: () => Promise.resolve(new Set()) },
        },
        {
          provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
          useValue: RELEASE_CATALOGUE_ENTRIES,
        },
      ],
    }).compile();
    app = module.createNestApplication();
    // The application's order: admission first, then the operation catalogue.
    app.useGlobalGuards(
      module.get(ReleaseAdmissionGuard),
      module.get(ReleaseOperationGuard),
    );
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });
  afterEach(async () => {
    await app.close();
  });
  it('sets only secure HttpOnly opaque custody and a session-bound CSRF display header', async () => {
    const response = await request(app.getHttpServer())
      .post('/practice/signup/bootstrap')
      .set(headers)
      .send({})
      .expect(200);
    expect(response.body).toEqual({ stage: 'register' });
    expect(response.headers['set-cookie'][0]).toMatch(
      /^__Host-bp_session=[A-Za-z0-9_.-]+; Path=\/; Secure; HttpOnly; SameSite=Lax;/,
    );
    expect(response.headers['set-cookie'][0]).not.toContain('Domain=');
    expect(response.headers['cache-control']).toBe('private, no-store');
    expect(response.headers['x-bp-csrf']).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(JSON.stringify(response.body)).not.toMatch(
      /challenge|subject|token|credential|handle/i,
    );
  });
  it('transfers exact registration fields and holds the challenge outside the browser', async () => {
    const csrf = f.policy.csrfToken(f.handle);
    const cookie = `__Host-bp_session=${f.handle}`;
    await request(app.getHttpServer())
      .post('/practice/signup/register')
      .set(headers)
      .set('Cookie', cookie)
      .set('X-BP-CSRF', csrf)
      .send({ email: 'founder@example.test', password: 'test-password-1!' })
      .expect(200, { stage: 'confirm_email' });
    expect(f.person.register).toHaveBeenCalledWith(
      {
        email: 'founder@example.test',
        password: 'test-password-1!',
        method: 'email_password',
      },
      expect.any(String),
    );
    f.query.mockResolvedValue([
      sessionRow({ stage: 'confirm_email', challenge_id: challengeId }),
    ]);
    await request(app.getHttpServer())
      .post('/practice/signup/confirm')
      .set(headers)
      .set('Cookie', cookie)
      .set('X-BP-CSRF', csrf)
      .send({ code: '000001' })
      .expect(200, { stage: 'school_details' });
    f.query.mockResolvedValue([sessionRow({ stage: 'school_details' })]);
    await request(app.getHttpServer())
      .get('/practice/signup/resume')
      .set(headers)
      .set('Cookie', cookie)
      .expect(200, { stage: 'school_details' });
  });
  it('confirms with exactly six decimal digits and no other code', async () => {
    for (const code of ['12345', '1234567', 'abcdef', 123456, undefined])
      await request(app.getHttpServer())
        .post('/practice/signup/confirm')
        .set(headers)
        .set('Cookie', `__Host-bp_session=${f.handle}`)
        .set('X-BP-CSRF', f.policy.csrfToken(f.handle))
        .send({ code })
        .expect(400);
    expect(f.person.confirm).not.toHaveBeenCalled();
    const published: { pattern: string } = Reflect.getMetadata(
      'swagger/apiModelProperties',
      SignupBffConfirmDto.prototype,
      'code',
    );
    expect(new RegExp(published.pattern).test('123456')).toBe(true);
    expect(new RegExp(published.pattern).test('12345')).toBe(false);
  });
  it.each([
    'tenant_id',
    'school_id',
    'subject_id',
    'role',
    'verified',
    'method',
  ])(
    'rejects caller input %s on registration before effects',
    async (field) => {
      await request(app.getHttpServer())
        .post('/practice/signup/register')
        .set(headers)
        .set('Cookie', `__Host-bp_session=${f.handle}`)
        .set('X-BP-CSRF', f.policy.csrfToken(f.handle))
        .send({
          email: 'founder@example.test',
          password: 'test-password-1!',
          [field]: 'injected',
        })
        .expect(400);
      expect(f.query).not.toHaveBeenCalled();
      expect(f.person.register).not.toHaveBeenCalled();
    },
  );
  it('refuses unsafe, cross-session, malformed and fixation requests before effects', async () => {
    const cookie = `__Host-bp_session=${f.handle}`;
    for (const extra of [
      {},
      { 'X-BP-CSRF': f.policy.csrfToken(f.crypto.createHandle().handle) },
      {
        'X-BP-CSRF': f.policy.csrfToken(f.handle),
        Origin: 'https://other.test',
      },
      {
        'X-BP-CSRF': f.policy.csrfToken(f.handle),
        Authorization: 'Bearer test-token-1',
      },
    ]) {
      await request(app.getHttpServer())
        .post('/practice/signup/register')
        .set(headers)
        .set('Cookie', cookie)
        .set(extra)
        .send({ email: 'founder@example.test', password: 'test-password-1!' })
        .expect(403);
    }
    await request(app.getHttpServer())
      .post('/practice/signup/bootstrap')
      .set(headers)
      .set('Cookie', cookie)
      .send({})
      .expect(403);
    await request(app.getHttpServer())
      .post('/practice/signup/bootstrap')
      .set(headers)
      .set('Authorization', 'Bearer test-token-1')
      .send({})
      .expect(403);
    await request(app.getHttpServer())
      .post('/practice/signup/bootstrap')
      .set(headers)
      .type('text')
      .send('x')
      .expect(403);
    await request(app.getHttpServer())
      .post('/practice/signup/bootstrap')
      .set({ ...headers, Origin: 'https://other.test' })
      .send({})
      .expect(403);
    await request(app.getHttpServer())
      .post('/practice/signup/confirm')
      .set(headers)
      .set('Cookie', cookie)
      .set('X-BP-CSRF', f.policy.csrfToken(f.handle))
      .send({ code: '000001', challenge_id: challengeId })
      .expect(400);
    await request(app.getHttpServer())
      .get('/practice/signup/resume')
      .set(headers)
      .expect(403);
    expect(f.query).not.toHaveBeenCalled();
    expect(f.person.register).not.toHaveBeenCalled();
  });
  const school = {
    name: 'Founders School',
    country_code: 'KE',
    institution_type: 'PRIMARY',
    topology: 'standalone',
    expected_student_count: 80,
  };
  const password = 'test-password-1!';
  /** Every mounted route, read from the controller so a new one cannot be missed. */
  function mountedRoutes() {
    const proto = SignupPersonBffController.prototype;
    return Object.getOwnPropertyNames(proto).flatMap((name) => {
      const handler: unknown = Object.getOwnPropertyDescriptor(
        proto,
        name,
      )?.value;
      if (name === 'constructor' || typeof handler !== 'function') return [];
      const path: unknown = Reflect.getMetadata('path', handler);
      if (typeof path !== 'string') return [];
      const method: unknown = Reflect.getMetadata('method', handler);
      return [
        {
          path: `/practice/signup/${path}`,
          get: method === RequestMethod.GET,
        },
      ];
    });
  }
  function addSchool(extra: Record<string, unknown> = {}) {
    return request(app.getHttpServer())
      .post('/practice/signup/school')
      .set(headers)
      .set('Cookie', `__Host-bp_session=${f.handle}`)
      .set('X-BP-CSRF', f.policy.csrfToken(f.handle))
      .set('Idempotency-Key', 'idem-0001')
      .send({ ...school, password, ...extra });
  }
  it('adds the school and replaces pre-school custody with the school session, returning no credential', async () => {
    const next = f.crypto.createHandle().handle;
    f.openSchool.open.mockResolvedValueOnce({
      handle: next,
      absoluteExpiresAt: new Date(Date.now() + 600_000),
      result: {
        schoolId: '10000000-0000-4000-8000-000000000020',
        trialEndsAt: '2027-01-21T12:00:00.000Z',
      },
    });
    const response = await addSchool().expect(200);
    expect(response.body).toEqual({
      stage: 'open',
      trialEndsAt: '2027-01-21T12:00:00.000Z',
    });
    expect(f.openSchool.open).toHaveBeenCalledWith(
      f.handle,
      password,
      'idem-0001',
      school,
    );
    expect(response.headers['set-cookie'][0]).toContain(
      `__Host-bp_session=${next};`,
    );
    expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(response.headers['x-bp-csrf']).toBe(f.policy.csrfToken(next));
    expect(JSON.stringify(response.body)).not.toMatch(/token|refresh|access/i);
  });
  it('refuses a caller-chosen identity, tenant or missing CSRF before any school effect', async () => {
    f.openSchool.open.mockClear();
    await addSchool({ tenant_id: 'tenant-1' }).expect(400);
    await addSchool({ founder_subject: 'person-1' }).expect(400);
    await request(app.getHttpServer())
      .post('/practice/signup/school')
      .set(headers)
      .set('Cookie', `__Host-bp_session=${f.handle}`)
      .send({ ...school, password })
      .expect(403);
    expect(f.openSchool.open).not.toHaveBeenCalled();
  });
  it('refuses add-school with a stable code while no trial offer authority is bound', async () => {
    const bound = f.runtime.openSchool;
    f.runtime.openSchool = null;
    try {
      const response = await addSchool().expect(503);
      expect(response.body.message).toBe('SCHOOL_TRIAL_OFFER_UNAVAILABLE');
    } finally {
      f.runtime.openSchool = bound;
    }
  });
  it('every route is refused in a release runtime before its own authority', async () => {
    const prior = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const routes = mountedRoutes();
      expect(routes.map((r) => r.path).sort()).toEqual(
        ['bootstrap', 'confirm', 'register', 'resume', 'school'].map(
          (name) => `/practice/signup/${name}`,
        ),
      );
      for (const route of routes) {
        const agent = request(app.getHttpServer());
        const call = route.get ? agent.get(route.path) : agent.post(route.path);
        // Pending registration: the disabled answer, never the authority's 503.
        const refused = await call.set(headers).send({}).expect(404);
        expect(JSON.stringify(refused.body)).toContain(
          'RELEASE.OPERATION.DISABLED',
        );
      }
      expect(f.query).not.toHaveBeenCalled();
      expect(f.admission.assertPractice).not.toHaveBeenCalled();
    } finally {
      process.env.NODE_ENV = prior;
    }
  });
  it('a null runtime is a closed refusal, never an accidental bootstrap', async () => {
    const module = await Test.createTestingModule({
      controllers: [SignupPersonBffController],
      providers: [{ provide: SIGNUP_PERSON_BFF_RUNTIME, useValue: null }],
    }).compile();
    const closed = module.createNestApplication();
    await closed.init();
    try {
      for (const route of mountedRoutes()) {
        const agent = request(closed.getHttpServer());
        const call = route.get ? agent.get(route.path) : agent.post(route.path);
        const response = await call
          .set(headers)
          .send({
            ...school,
            password,
            email: 'a@example.test',
            code: '000001',
          })
          .expect(404);
        expect(response.body.message).toBe('RELEASE.OPERATION.DISABLED');
      }
    } finally {
      await closed.close();
    }
  });
});
