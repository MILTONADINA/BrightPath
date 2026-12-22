import { Test } from '@nestjs/testing';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { SelfSignupRuntime } from './signup.controller';
import { SelfSignupModule } from './signup.module';
import { BffHttpPolicy } from '../bff-http-policy.helper';
import { BffSessionCrypto } from '../bff-session-crypto.helper';
import { SignupPersonConfirmDto } from '../dto/signup-intent-person.dto';
import { challengeId, email, input, signupFixture } from './signup.spec-helper';

const origin = 'https://portal.example.test';
const headers = {
  Origin: origin,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};
const policy = () =>
  new BffHttpPolicy(
    origin,
    3600,
    new BffSessionCrypto('test', [
      {
        id: 'test',
        handleKey: Buffer.alloc(32, 1),
        encryptionKey: Buffer.alloc(32, 2),
      },
    ]),
  );

async function application(
  runtime: SelfSignupRuntime | null,
): Promise<INestApplication> {
  const module = await Test.createTestingModule({
    imports: [
      runtime ? SelfSignupModule.forPractice(runtime) : SelfSignupModule,
    ],
  }).compile();
  const app = module.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return app;
}

describe('practice NestJS HTTP registration boundary', () => {
  it('refuses production module configuration before routes can be mounted', () => {
    const f = signupFixture();
    expect(() =>
      SelfSignupModule.forPractice({
        service: f.service,
        policy: policy(),
        environment: () => ({ NODE_ENV: 'production' }),
      }),
    ).toThrow('RELEASE.OPERATION.DISABLED');
  });
  it('publishes a confirmation pattern accepting exactly six decimal digits', () => {
    const metadata: { pattern: string } = Reflect.getMetadata(
      'swagger/apiModelProperties',
      SignupPersonConfirmDto.prototype,
      'code',
    );
    expect(new RegExp(metadata.pattern).test('123456')).toBe(true);
    expect(new RegExp(metadata.pattern).test('12345')).toBe(false);
  });
  let app: INestApplication;
  let f: ReturnType<typeof signupFixture>;
  beforeEach(async () => {
    f = signupFixture();
    app = await application({
      service: f.service,
      policy: policy(),
      environment: f.environment,
    });
  });
  afterEach(async () => {
    await app.close();
  });

  it('transports exact validated fields to the backend and never returns a provider token or school access', async () => {
    const result = await request(app.getHttpServer())
      .post('/auth/self-signup/register')
      .set(headers)
      .send(input())
      .expect(200);
    expect(result.body).toEqual({
      accepted: true,
      challenge_id: expect.any(String),
    });
    expect(result.headers['set-cookie']).toBeUndefined();
    expect(result.headers['cache-control']).toBe('private, no-store');
    expect(f.provider.create).toHaveBeenCalledWith({
      id: f.row.subject_id,
      email,
      password: input().password,
    });
    expect(f.store.charge).toHaveBeenCalledWith(
      'register',
      expect.objectContaining({
        address: expect.stringMatching(/^[a-f0-9]{64}$/),
        mailbox: f.crypto.budget('mailbox', email),
      }),
      expect.any(String),
    );
    const resent = await request(app.getHttpServer())
      .post('/auth/self-signup/resend')
      .set(headers)
      .send({ email })
      .expect(200);
    expect(resent.body).toEqual({
      accepted: true,
      challenge_id: expect.any(String),
    });
    expect(f.provider.create).toHaveBeenCalledTimes(1);
    f.provider.read.mockResolvedValue({ ...f.subject, confirmed: true });
    await request(app.getHttpServer())
      .post('/auth/self-signup/confirm')
      .set(headers)
      .send({ challenge_id: challengeId, code: '123456' })
      .expect(200, { confirmed: true });
    expect(f.store.claim).toHaveBeenCalledWith(
      challengeId,
      f.crypto.proof(challengeId, '123456'),
    );
    f.store.claim.mockResolvedValueOnce(null);
    await request(app.getHttpServer())
      .post('/auth/self-signup/confirm')
      .set(headers)
      .send({ challenge_id: challengeId, code: '123456' })
      .expect(400);
    expect(f.provider.confirm).toHaveBeenCalledTimes(1);
  });

  it.each(['tenant_id', 'school_id', 'subject_id', 'role', 'verified'])(
    'rejects caller privilege input %s before effects',
    async (field) => {
      await request(app.getHttpServer())
        .post('/auth/self-signup/register')
        .set(headers)
        .send({ ...input(), [field]: 'injected' })
        .expect(400);
      expect(f.provider.create).not.toHaveBeenCalled();
    },
  );

  it.each(['phone', 'social'])(
    'keeps %s explicitly refused over HTTP',
    async (method) => {
      const result = await request(app.getHttpServer())
        .post('/auth/self-signup/register')
        .set(headers)
        .send({ ...input(), method })
        .expect(400);
      expect(result.body.message).toBe('SELF_SIGNUP_METHOD_DISABLED');
      expect(f.provider.create).not.toHaveBeenCalled();
    },
  );

  it.each([
    { Origin: 'https://other.example.test' },
    { 'Sec-Fetch-Site': 'cross-site' },
    { Authorization: ['Bearer', 'test', '1'].join(' ') },
    { Cookie: '__Host-bp_session=malformed' },
  ])(
    'rejects unsafe origin/credential intake before effects',
    async (overrides) => {
      await request(app.getHttpServer())
        .post('/auth/self-signup/register')
        .set({ ...headers, ...overrides })
        .send(input())
        .expect(403);
      expect(f.store.charge).not.toHaveBeenCalled();
      expect(f.provider.create).not.toHaveBeenCalled();
    },
  );

  it('refuses form submissions and malformed/extra confirmation fields', async () => {
    await request(app.getHttpServer())
      .post('/auth/self-signup/resend')
      .set(headers)
      .type('form')
      .send({ email })
      .expect(403);
    await request(app.getHttpServer())
      .post('/auth/self-signup/confirm')
      .set(headers)
      .send({ challenge_id: 'bad', code: '123456' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/auth/self-signup/confirm')
      .set(headers)
      .send({
        challenge_id: challengeId,
        code: '123456',
        subject_id: f.row.subject_id,
      })
      .expect(400);
    expect(f.store.claim).not.toHaveBeenCalled();
  });

  it('refuses production even when manually mounted; an absent runtime refuses too', async () => {
    f.environment.mockReturnValue({ NODE_ENV: 'production' });
    await request(app.getHttpServer())
      .post('/auth/self-signup/register')
      .set(headers)
      .send(input())
      .expect(404);
    expect(f.provider.create).not.toHaveBeenCalled();
    const absent = await application(null);
    try {
      await request(absent.getHttpServer())
        .post('/auth/self-signup/resend')
        .set(headers)
        .send({ email })
        .expect(404);
    } finally {
      await absent.close();
    }
  });
});
