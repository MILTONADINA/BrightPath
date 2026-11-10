import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { AuthMfaController } from './auth-mfa.controller';
import { AuthElevationController } from './auth-elevation.controller';
import { AuthSetupController } from './auth-setup.controller';
import { BffIntakeGate } from './bff-intake.gate';
import { BFF_COOKIE, BffHttpPolicy } from './bff-http-policy.helper';
import { BffSessionCrypto } from './bff-session-crypto.helper';
import { BFF_WEB_SESSION_RUNTIME } from './bff-web-session.runtime';

const origin = 'https://portal.brightpath.example';
const userId = '20000000-0000-4000-8000-000000000007';
const factorId = '50000000-0000-4000-8000-000000000001';
const browser = {
  Origin: origin,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};
const key = 'idem-key-0001';

const crypto = new BffSessionCrypto('v1', [
  {
    id: 'v1',
    handleKey: Buffer.alloc(32, 1),
    encryptionKey: Buffer.alloc(32, 2),
  },
]);
const policy = new BffHttpPolicy(origin, 3600, crypto);
/** Real keyed handles: the policy rejects anything it could not have issued. */
const H = {
  first: crypto.createHandle().handle,
  rotated: crypto.createHandle().handle,
  elevated: crypto.createHandle().handle,
};

function session(handle: string) {
  return {
    handle,
    principal: {
      userId,
      tenant_id: null,
      role: 'authenticated',
      mustChangePassword: false,
    },
    absoluteExpiresAt: new Date(Date.now() + 3_600_000),
  };
}

/** Builds the runtime double; only the injected surfaces are exercised. */
function runtimeDouble(live: { handle: string }) {
  const authenticator = {
    authenticate: jest.fn(async (handle: string) => {
      if (handle !== live.handle)
        throw new UnauthorizedException('BFF session is unavailable');
      return {
        userId,
        tenant_id: null,
        role: 'authenticated',
        mustChangePassword: false,
      };
    }),
  };
  const setup = { complete: jest.fn(async () => undefined) };
  const mfa = {
    enroll: jest.fn(async () => ({
      factorId,
      qrCode: 'data:image/svg+xml;base64,AAAA',
      secret: 'JBSWY3DPEHPK3PXP',
      uri: 'otpauth://totp/x',
    })),
    challenge: jest.fn(async () => {
      live.handle = H.rotated;
      return session(H.rotated);
    }),
    elevate: jest.fn(async () => {
      live.handle = H.elevated;
      return session(H.elevated);
    }),
    remove: jest.fn(async () => undefined),
  };
  return {
    policy,
    authenticator,
    setup,
    mfa,
    lifecycle: undefined,
    recovery: undefined,
    idleMs: 900_000,
  };
}

async function appWith(runtime: unknown): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [
      AuthSetupController,
      AuthMfaController,
      AuthElevationController,
    ],
    providers: [
      { provide: BFF_WEB_SESSION_RUNTIME, useValue: runtime },
      { provide: APP_GUARD, useClass: BffIntakeGate },
    ],
  }).compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
  );
  await app.init();
  return app;
}

/** Cookie + CSRF proof for the live handle, as the portal sends it. */
function signed(handle: string) {
  return {
    ...browser,
    Cookie: `${BFF_COOKIE}=${handle}`,
    'X-BP-CSRF': policy.csrfToken(handle),
  };
}

describe('ceremony routes over HTTP (BP-IDENTITY-RECOVERY-001, FR-004)', () => {
  describe('invitation setup', () => {
    let app: INestApplication;
    let runtime: ReturnType<typeof runtimeDouble>;

    beforeEach(async () => {
      runtime = runtimeDouble({ handle: H.first });
      app = await appWith(runtime);
    });
    afterEach(async () => app.close());

    it('completes with 204, no cookie and no session', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/setup/complete')
        .set(browser)
        .set('Idempotency-Key', key)
        .send({
          invitationToken: 'invite-token-0123',
          password: 'pass-0123456',
        });
      expect(res.status).toBe(204);
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(runtime.setup.complete).toHaveBeenCalledWith(
        'invite-token-0123',
        'pass-0123456',
      );
    });

    it('requires an Idempotency-Key before any effect', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/setup/complete')
        .set(browser)
        .send({
          invitationToken: 'invite-token-0123',
          password: 'pass-0123456',
        });
      expect(res.status).toBe(400);
      expect(runtime.setup.complete).not.toHaveBeenCalled();
    });

    it('rejects extra fields before any effect', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/setup/complete')
        .set(browser)
        .set('Idempotency-Key', key)
        .send({
          invitationToken: 'invite-token-0123',
          password: 'pass-0123456',
          role: 'admin',
        });
      expect(res.status).toBe(400);
      expect(runtime.setup.complete).not.toHaveBeenCalled();
    });

    it('answers the same generic body for unknown, expired and replayed links', async () => {
      runtime.setup.complete.mockRejectedValue(
        new BadRequestException('Setup could not be completed'),
      );
      const bodies = [];
      for (const token of [
        'unknown-token-0001',
        'expired-token-0002',
        'used-token-00003',
      ]) {
        const res = await request(app.getHttpServer())
          .post('/auth/setup/complete')
          .set(browser)
          .set('Idempotency-Key', key)
          .send({ invitationToken: token, password: 'pass-0123456' });
        expect(res.status).toBe(400);
        bodies.push(JSON.stringify(res.body));
      }
      expect(new Set(bodies).size).toBe(1);
      expect(bodies[0]).toContain('Setup could not be completed');
      expect(bodies[0]).not.toMatch(/invit|email|expired|used/i);
    });

    it('answers 404 while BFF is off', async () => {
      const off = await appWith(null);
      try {
        await request(off.getHttpServer())
          .post('/auth/setup/complete')
          .set(browser)
          .set('Idempotency-Key', key)
          .send({
            invitationToken: 'invite-token-0123',
            password: 'pass-0123456',
          })
          .expect(404);
      } finally {
        await off.close();
      }
    });
  });

  describe('MFA and elevation (cookie + CSRF)', () => {
    let app: INestApplication;
    let runtime: ReturnType<typeof runtimeDouble>;
    let live: { handle: string };

    beforeEach(async () => {
      live = { handle: H.first };
      runtime = runtimeDouble(live);
      app = await appWith(runtime);
    });
    afterEach(async () => app.close());

    it('enrol returns factor material once, never cached or shared', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/mfa/enroll')
        .set(signed(H.first))
        .set('Idempotency-Key', key)
        .expect(201);
      expect(res.body).toEqual({
        factorId,
        qrCode: 'data:image/svg+xml;base64,AAAA',
        secret: 'JBSWY3DPEHPK3PXP',
        uri: 'otpauth://totp/x',
      });
      expect(res.headers['cache-control']).toBe('private, no-store');
    });

    it('denies enrolment without a portal cookie', async () => {
      await request(app.getHttpServer())
        .post('/auth/mfa/enroll')
        .set(browser)
        .set('Idempotency-Key', key)
        .expect(401);
      expect(runtime.mfa.enroll).not.toHaveBeenCalled();
    });

    it.each([
      [
        'missing CSRF',
        (h: Record<string, string>) => ({ ...h, 'X-BP-CSRF': undefined }),
      ],
      [
        'stale CSRF',
        (h: Record<string, string>) => ({ ...h, 'X-BP-CSRF': 'A'.repeat(43) }),
      ],
      [
        'foreign Origin',
        (h: Record<string, string>) => ({
          ...h,
          Origin: 'https://evil.example',
        }),
      ],
    ])(
      'denies enrolment before any provider call: %s',
      async (_name, mutate) => {
        const headers = mutate(signed(H.first));
        const req = request(app.getHttpServer()).post('/auth/mfa/enroll');
        for (const [k, v] of Object.entries(headers))
          if (v !== undefined) req.set(k, v);
        await req.set('Idempotency-Key', key).expect(403);
        expect(runtime.mfa.enroll).not.toHaveBeenCalled();
      },
    );

    it('a pending enrolment conflict answers 409 with no factor material', async () => {
      runtime.mfa.enroll.mockRejectedValueOnce(
        new ConflictException({
          code: 'MFA_ENROLMENT_CONFLICT',
          message: 'Authenticator setup is already in progress.',
        }),
      );
      const res = await request(app.getHttpServer())
        .post('/auth/mfa/enroll')
        .set(signed(H.first))
        .set('Idempotency-Key', key)
        .expect(409);
      expect(JSON.stringify(res.body)).not.toMatch(/secret|qr|otpauth/i);
    });

    it('challenge rotates the cookie to the new handle and returns no body', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/mfa/challenge')
        .set(signed(H.first))
        .set('Idempotency-Key', key)
        .send({ code: '123456' })
        .expect(204);
      expect(res.text).toBe('');
      expect(res.headers['set-cookie'][0]).toContain(
        `${BFF_COOKIE}=${H.rotated}`,
      );
      expect(runtime.mfa.challenge).toHaveBeenCalledWith(H.first, '123456');
    });

    it('a wrong challenge code is refused with no provider text', async () => {
      runtime.mfa.challenge.mockRejectedValueOnce(
        new UnauthorizedException('Verification code was not accepted'),
      );
      const res = await request(app.getHttpServer())
        .post('/auth/mfa/challenge')
        .set(signed(H.first))
        .set('Idempotency-Key', key)
        .send({ code: '000000' })
        .expect(401);
      expect(JSON.stringify(res.body)).not.toMatch(/factor|token|secret/i);
    });

    it('rejects a malformed TOTP code before any provider call', async () => {
      await request(app.getHttpServer())
        .post('/auth/mfa/challenge')
        .set(signed(H.first))
        .set('Idempotency-Key', key)
        .send({ code: '12345' })
        .expect(400);
      await request(app.getHttpServer())
        .post('/auth/session/elevate')
        .set(signed(H.first))
        .set('Idempotency-Key', key)
        .send({ password: 'pw', code: 'abcdef' })
        .expect(400);
      expect(runtime.mfa.challenge).not.toHaveBeenCalled();
      expect(runtime.mfa.elevate).not.toHaveBeenCalled();
    });

    it('elevation rotates the cookie; the old handle is dead afterwards', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/session/elevate')
        .set(signed(H.first))
        .set('Idempotency-Key', key)
        .send({ password: 'pass-0123456', code: '123456' })
        .expect(204);
      expect(res.headers['set-cookie'][0]).toContain(
        `${BFF_COOKIE}=${H.elevated}`,
      );
      await request(app.getHttpServer())
        .post('/auth/mfa/enroll')
        .set(signed(H.first))
        .set('Idempotency-Key', key)
        .expect(401);
    });

    it('removal without fresh elevation answers 403 STEP_UP_REQUIRED', async () => {
      runtime.mfa.remove.mockRejectedValueOnce(
        new ForbiddenException({
          code: 'STEP_UP_REQUIRED',
          message: 'Fresh password and authenticator code are required.',
        }),
      );
      const res = await request(app.getHttpServer())
        .post('/auth/mfa/remove')
        .set(signed(H.first))
        .set('Idempotency-Key', key)
        .send({ factorId })
        .expect(403);
      expect(res.body).toMatchObject({ code: 'STEP_UP_REQUIRED' });
      expect(runtime.mfa.remove).toHaveBeenCalledWith(H.first, factorId);
    });

    it('removal with fresh elevation clears the cookie', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/mfa/remove')
        .set(signed(H.first))
        .set('Idempotency-Key', key)
        .send({ factorId })
        .expect(204);
      expect(res.headers['set-cookie'][0]).toContain(`${BFF_COOKIE}=;`);
    });

    it('removal refuses a non-UUID factor id before any call', async () => {
      await request(app.getHttpServer())
        .post('/auth/mfa/remove')
        .set(signed(H.first))
        .set('Idempotency-Key', key)
        .send({ factorId: 'not-a-uuid' })
        .expect(400);
      expect(runtime.mfa.remove).not.toHaveBeenCalled();
    });

    it('answers 404 on every MFA route while BFF is off', async () => {
      const off = await appWith(null);
      try {
        await request(off.getHttpServer())
          .post('/auth/mfa/enroll')
          .set(browser)
          .set('Idempotency-Key', key)
          .expect(404);
        await request(off.getHttpServer())
          .post('/auth/session/elevate')
          .set(browser)
          .set('Idempotency-Key', key)
          .send({ password: 'pw', code: '123456' })
          .expect(404);
      } finally {
        await off.close();
      }
    });
  });
});
