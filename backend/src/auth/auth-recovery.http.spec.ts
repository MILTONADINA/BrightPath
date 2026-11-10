import {
  BadRequestException,
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { AuthRecoveryController } from './auth-recovery.controller';
import { BFF_WEB_SESSION_RUNTIME } from './bff-web-session.runtime';

async function appWith(runtime: unknown): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [AuthRecoveryController],
    providers: [{ provide: BFF_WEB_SESSION_RUNTIME, useValue: runtime }],
  }).compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
  );
  await app.init();
  return app;
}

describe('AuthRecoveryController (HTTP contract, BP-IDENTITY-RECOVERY-001)', () => {
  let app: INestApplication;
  const recovery = {
    request: jest.fn(),
    complete: jest.fn(),
  };

  beforeAll(async () => {
    app = await appWith({ recovery });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    recovery.request.mockReset().mockResolvedValue(undefined);
    recovery.complete.mockReset().mockResolvedValue(undefined);
  });

  it('answers 202 with an empty body for any valid address', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/recovery/request')
      .send({ email: 'nobody@school.example' });
    expect(res.status).toBe(202);
    expect(res.text).toBe('');
    expect(recovery.request).toHaveBeenCalledWith('nobody@school.example');
  });

  it('rejects a malformed or extra-field request before any provider call', async () => {
    const bad = await request(app.getHttpServer())
      .post('/auth/recovery/request')
      .send({ email: 'not-an-email' });
    expect(bad.status).toBe(400);
    const extra = await request(app.getHttpServer())
      .post('/auth/recovery/request')
      .send({ email: 'a@b.example', redirectTo: 'https://evil.example' });
    expect(extra.status).toBe(400);
    expect(recovery.request).not.toHaveBeenCalled();
  });

  it('completes with 204 and passes only the token hash and password through', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/recovery/complete')
      .send({ tokenHash: 'hash-1', password: 'new-password-1' });
    expect(res.status).toBe(204);
    expect(recovery.complete).toHaveBeenCalledWith('hash-1', 'new-password-1');
  });

  it('refuses incomplete completion bodies before any provider call', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/recovery/complete')
      .send({ tokenHash: 'hash-1' });
    expect(res.status).toBe(400);
    expect(recovery.complete).not.toHaveBeenCalled();
  });

  it('returns the generic refusal and no provider text on a rejected completion', async () => {
    recovery.complete.mockRejectedValueOnce(
      new BadRequestException('Recovery could not be completed'),
    );
    const res = await request(app.getHttpServer())
      .post('/auth/recovery/complete')
      .send({ tokenHash: 'stale', password: 'new-password-1' });
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).toContain(
      'Recovery could not be completed',
    );
    expect(JSON.stringify(res.body)).not.toMatch(/token_hash|stale|provider/i);
  });
});

describe('AuthRecoveryController with BFF disabled', () => {
  it('answers 404 on both routes when the runtime is null', async () => {
    const app = await appWith(null);
    try {
      await request(app.getHttpServer())
        .post('/auth/recovery/request')
        .send({ email: 'a@b.example' })
        .expect(404);
      await request(app.getHttpServer())
        .post('/auth/recovery/complete')
        .send({ tokenHash: 'h', password: 'p' })
        .expect(404);
    } finally {
      await app.close();
    }
  });
});
