import {
  UnauthorizedException,
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PassportModule, PassportStrategy } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import type { AddressInfo } from 'node:net';
import { Strategy as BearerStrategy } from 'passport-http-bearer';
import request = require('supertest');
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { capturedToken } from '../transactional-mail/adapters/capture-mail.adapter';
import { DisabledMailAdapter } from '../transactional-mail/adapters/disabled-mail.adapter';
import { TransactionalMailService } from '../transactional-mail/transactional-mail.service';
import {
  GOOD_PASSWORD,
  OLD_PASSWORD,
  PORTAL_ORIGIN,
  TENANT_ID,
  USER_ID,
  makeCeremonyHarness,
  type CeremonyHarness,
} from '../../test/support/bff-ceremony-fixtures';
import { BffCeremonyController } from './bff-ceremony.controller';
import { BffCeremonyRuntime } from './bff-ceremony.runtime';
import { BffCeremonyService } from './bff-ceremony.service';
import { BFF_COOKIE } from './bff-http-policy.helper';
import { BffRequestIntakeGuard } from './bff-request-intake.guard';
import { BffWebSessionRuntime } from './bff-web-session.runtime';
import { BffWebSessionService } from './bff-web-session.service';
import { SupabaseGuard } from './supabase.guard';
import { double } from '../../test/support/test-double';

class NativeBearerStrategy extends PassportStrategy(BearerStrategy, 'jwt') {
  validate(token: string) {
    if (token !== 'native-token') throw new UnauthorizedException();
    return { sub: USER_ID, tenant_id: TENANT_ID };
  }
}

const browser = {
  Origin: PORTAL_ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};

/**
 * INV-SEC-030: the real controller, service, ceremony policy, request intake,
 * validation pipe and error envelope over HTTP. Storage, provider and the mail
 * provider are in-memory doubles (the real SQL is proved by the gate-[17]
 * PostgreSQL spec); this proves the route contract and guard composition.
 */
describe('identity ceremony routes over HTTP', () => {
  let app: INestApplication;
  let baseUrl = '';
  let h: CeremonyHarness;
  let enabled = true;
  const principal = {
    userId: USER_ID,
    sub: USER_ID,
    email: 'teacher@school.example',
    tenant_id: TENANT_ID,
    sessionId: 'provider-session-1',
    exp: Math.floor(Date.now() / 1000) + 600,
    mustChangePassword: false,
  };

  const boot = async (mail?: TransactionalMailService) => {
    enabled = true;
    h = makeCeremonyHarness();
    h.directory.add();
    h.authenticator.authenticateWithMaterial.mockImplementation(() =>
      Promise.resolve({ principal, material: {} }),
    );
    const sessionCrypto = h.crypto;
    h.lifecycle.passwordLogin.mockImplementation(() =>
      Promise.resolve({
        handle: sessionCrypto.createHandle().handle,
        principal: {
          ...principal,
          sessionId: 'provider-session-1',
          mustChangePassword: false,
        },
        binding: { scope: 'tenant', tenantId: TENANT_ID },
        emailConfirmedAt: new Date('2026-09-01T08:00:00.000Z'),
        idleExpiresAt: new Date(Date.now() + 600_000),
        absoluteExpiresAt: new Date(Date.now() + 3_600_000),
      }),
    );
    const ceremonyRuntime = {
      get components() {
        return enabled ? h.components : null;
      },
    };
    const module = await Test.createTestingModule({
      imports: [PassportModule],
      controllers: [BffCeremonyController],
      providers: [
        NativeBearerStrategy,
        { provide: BffCeremonyRuntime, useValue: ceremonyRuntime },
        {
          provide: BffWebSessionRuntime,
          useValue: { components: h.components.web },
        },
        { provide: TransactionalMailService, useValue: mail ?? h.mail },
        BffWebSessionService,
        BffCeremonyService,
        SupabaseGuard,
      ],
    }).compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalGuards(
      new BffRequestIntakeGuard(
        h.policy,
        { authenticate: () => Promise.resolve(principal) },
        app.get(Reflector),
      ),
    );
    await app.listen(0, '127.0.0.1');
    baseUrl = `http://127.0.0.1:${(app.getHttpServer() as { address: () => AddressInfo }).address().port}`;
  };

  beforeEach(async () => boot());
  afterEach(async () => app?.close());

  const post = (
    path: string,
    body: unknown,
    headers: Record<string, string> = browser,
  ) =>
    request(baseUrl)
      .post(`/auth/web-session/${path}`)
      .set(headers)
      .send(body as object);
  const session = () => h.crypto.createHandle().handle;
  const asSession = (handle: string, csrf = h.policy.csrfToken(handle)) => ({
    ...browser,
    Cookie: `${BFF_COOKIE}=${handle}`,
    'X-BP-CSRF': csrf,
  });
  const codeOf = (res: request.Response) => res.body?.error?.code;

  describe('recovery request', () => {
    it('answers identically for a known and an unknown mailbox, mailing only the known one', async () => {
      const known = await post('recovery/request', {
        email: 'Teacher@School.Example',
      });
      const unknown = await post('recovery/request', {
        email: 'nobody@school.example',
      });
      expect(known.status).toBe(202);
      expect(unknown.status).toBe(202);
      expect(known.body).toEqual({ accepted: true });
      expect(unknown.body).toEqual(known.body);
      expect(known.headers['cache-control']).toBe('private, no-store');
      expect(unknown.headers['cache-control']).toBe(
        known.headers['cache-control'],
      );
      expect(known.headers['set-cookie']).toBeUndefined();
      expect(h.capture.messages).toHaveLength(1);
      expect(h.capture.messages[0].to).toBe('teacher@school.example');
    });

    it('is unavailable, as a deployment fact, while no mail provider is enabled', async () => {
      await app.close();
      await boot(new TransactionalMailService(new DisabledMailAdapter(), null));
      const res = await post('recovery/request', {
        email: 'teacher@school.example',
      });
      expect(res.status).toBe(503);
      expect(codeOf(res)).toBe('CEREMONY_UNAVAILABLE');
      expect(h.store.rows).toHaveLength(0);
    });

    it.each([
      ['no Origin', { ...browser, Origin: undefined }],
      ['a foreign Origin', { ...browser, Origin: 'https://evil.example' }],
      ['a cross-site fetch', { ...browser, 'Sec-Fetch-Site': 'cross-site' }],
      ['a navigation', { ...browser, 'Sec-Fetch-Mode': 'navigate' }],
      [
        'an Authorization header',
        { ...browser, Authorization: 'Bearer native-token' },
      ],
      [
        'a form body',
        { ...browser, 'Content-Type': 'application/x-www-form-urlencoded' },
      ],
    ])('refuses %s before any lookup or mail', async (_name, headers) => {
      const clean = Object.fromEntries(
        Object.entries(headers).filter(([, value]) => value !== undefined),
      ) as Record<string, string>;
      const res = await request(baseUrl)
        .post('/auth/web-session/recovery/request')
        .set(clean)
        .send(
          'Content-Type' in headers
            ? 'email=teacher%40school.example'
            : { email: 'teacher@school.example' },
        );
      expect(res.status).toBe(403);
      expect(h.store.rows).toHaveLength(0);
      expect(h.capture.messages).toHaveLength(0);
    });

    it('validates the body strictly', async () => {
      for (const body of [
        {},
        { email: 'not-an-email' },
        { email: 'a@b.example', extra: 1 },
      ]) {
        const res = await post('recovery/request', body);
        expect(res.status).toBe(400);
        expect(codeOf(res)).toBe('VALIDATION.FAILED');
      }
      expect(h.capture.messages).toHaveLength(0);
    });
  });

  describe('link redemption', () => {
    const tokenFor = async (route: string) => {
      const mailbox = 'teacher@school.example';
      if (route === 'recovery') {
        await post('recovery/request', { email: mailbox });
      } else {
        // account setup links are issued by provisioning, not a public route
        const { AccountSetupService } = await import('./account-setup.service');
        await new AccountSetupService(
          { components: h.components } as never,
          h.mail,
          () => h.clock.now,
        ).issueAndSend({ userId: USER_ID, email: mailbox });
      }
      return capturedToken(h.capture.messages.at(-1)!);
    };

    it('changes the password once, issues NO session, and answers the second use identically to any refusal', async () => {
      const token = await tokenFor('recovery');
      const done = await post('recovery/complete', {
        token,
        password: GOOD_PASSWORD,
      });
      expect(done.status).toBe(204);
      expect(done.headers['set-cookie']).toBeUndefined();
      expect(h.admin.passwords.get(USER_ID)).toBe(GOOD_PASSWORD);
      expect(h.effects.revoked).toEqual([USER_ID]);

      const again = await post('recovery/complete', {
        token,
        password: GOOD_PASSWORD,
      });
      const unknown = await post('recovery/complete', {
        token: 'k1.' + 'A'.repeat(43),
        password: GOOD_PASSWORD,
      });
      for (const res of [again, unknown]) {
        expect(res.status).toBe(401);
        expect(codeOf(res)).toBe('CEREMONY_LINK_INVALID');
      }
      expect(again.body.error.message).toBe(unknown.body.error.message);
    });

    it('keeps the token out of every URL and requires the exact body shape', async () => {
      const token = await tokenFor('recovery');
      const viaQuery = await request(baseUrl)
        .post(`/auth/web-session/recovery/complete?token=${token}`)
        .set(browser)
        .send({ password: GOOD_PASSWORD });
      expect(viaQuery.status).toBe(400);
      for (const body of [
        { token: 'short', password: GOOD_PASSWORD },
        { token, password: '' },
        { token, password: GOOD_PASSWORD, userId: USER_ID },
        { token: `${token}`, password: 'x'.repeat(201) },
      ])
        expect((await post('recovery/complete', body)).status).toBe(400);
      expect(h.admin.setCalls).toHaveLength(0);
      expect(h.store.rows[0].state).toBe('ISSUED');
    });

    it('a weak password is a 400 with the reasons and does not burn the link', async () => {
      const token = await tokenFor('recovery');
      const weak = await post('recovery/complete', {
        token,
        password: 'short',
      });
      expect(weak.status).toBe(400);
      expect(weak.body.error.errors.fields).toEqual(
        expect.arrayContaining(['Must be at least 12 characters']),
      );
      expect(
        (await post('recovery/complete', { token, password: GOOD_PASSWORD }))
          .status,
      ).toBe(204);
    });

    it('never mixes purposes: a setup link is not a recovery link', async () => {
      const setup = await tokenFor('account_setup');
      const wrong = await post('recovery/complete', {
        token: setup,
        password: GOOD_PASSWORD,
      });
      expect(wrong.status).toBe(401);
      h.directory.add({ emailConfirmedAt: null });
      const right = await post('setup/complete', {
        token: setup,
        password: GOOD_PASSWORD,
      });
      expect(right.status).toBe(204);
      expect(h.admin.setCalls.at(-1)).toEqual({
        userId: USER_ID,
        confirmEmail: true,
      });
    });

    it('ignores a presented session cookie: it is never authority here', async () => {
      const token = await tokenFor('recovery');
      const handle = session();
      const res = await request(baseUrl)
        .post('/auth/web-session/recovery/complete')
        .set({ ...browser, Cookie: `${BFF_COOKIE}=${handle}` })
        .send({ token, password: GOOD_PASSWORD });
      expect(res.status).toBe(204);
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(h.authenticator.authenticateWithMaterial).not.toHaveBeenCalled();
    });
  });

  describe('step-up and password change', () => {
    it('re-authenticates the cookie session and answers its freshness window', async () => {
      const handle = session();
      const res = await post(
        'reauth',
        { password: OLD_PASSWORD },
        asSession(handle),
      );
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        reauthenticatedAt: expect.any(String),
        validForSeconds: 900,
      });
      expect(h.effects.reauthed).toHaveLength(1);
      expect(h.effects.reauthed[0].sessionId).toBe('provider-session-1');
      expect(JSON.stringify(res.body)).not.toContain(OLD_PASSWORD);
    });

    it('refuses a wrong password, a missing CSRF value, no cookie and a native Bearer caller', async () => {
      const handle = session();
      const wrong = await post(
        'reauth',
        { password: 'nope' },
        asSession(handle),
      );
      expect(wrong.status).toBe(401);
      expect(codeOf(wrong)).toBe('CURRENT_PASSWORD_INVALID');
      expect(
        (
          await post(
            'reauth',
            { password: OLD_PASSWORD },
            asSession(handle, 'x'.repeat(43)),
          )
        ).status,
      ).toBe(403);
      expect((await post('reauth', { password: OLD_PASSWORD })).status).toBe(
        401,
      );
      const native = await post(
        'reauth',
        { password: OLD_PASSWORD },
        {
          ...browser,
          Authorization: 'Bearer native-token',
        },
      );
      // A Bearer principal passes the guard, but a cookie session is required.
      expect([401, 403]).toContain(native.status);
      expect(h.effects.reauthed).toHaveLength(0);
    });

    it('changes the password and replaces the cookie with a new session', async () => {
      const handle = session();
      const res = await post(
        'password/change',
        { currentPassword: OLD_PASSWORD, newPassword: GOOD_PASSWORD },
        asSession(handle),
      );
      expect(res.status).toBe(200);
      expect(res.body.passwordChanged).toBe(true);
      expect(res.body.session.principal.userId).toBe(USER_ID);
      const cookie = double<string[]>(res.headers['set-cookie']).find((c) =>
        c.startsWith(`${BFF_COOKIE}=`),
      )!;
      const fresh = cookie.split(';')[0].slice(BFF_COOKIE.length + 1);
      expect(fresh).not.toBe(handle);
      expect(res.body.session.csrfToken).toBe(h.policy.csrfToken(fresh));
      expect(cookie).toMatch(/Secure; HttpOnly; SameSite=Lax/);
      expect(h.effects.portalRevoked).toEqual([USER_ID]);
      expect(h.effects.nativeTerminated).toEqual([
        { userId: USER_ID, keep: 'provider-session-1' },
      ]);
      expect(h.effects.cleared).toEqual([USER_ID]);
      expect(h.capture.messages.map((m) => m.kind)).toEqual([
        'password_changed',
      ]);
      expect(JSON.stringify(res.body)).not.toContain(GOOD_PASSWORD);
    });

    it('clears the dead cookie and tells the user to sign in when no replacement could be minted', async () => {
      h.lifecycle.passwordLogin.mockRejectedValue(new Error('provider outage'));
      const res = await post(
        'password/change',
        { currentPassword: OLD_PASSWORD, newPassword: GOOD_PASSWORD },
        asSession(session()),
      );
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ passwordChanged: true, session: null });
      const cookie = double<string[]>(res.headers['set-cookie'])[0];
      expect(cookie).toMatch(new RegExp(`^${BFF_COOKIE}=; .*Max-Age=0`));
    });

    it.each([
      [
        'a wrong current password',
        { currentPassword: 'nope', newPassword: GOOD_PASSWORD },
        401,
      ],
      [
        'a weak new password',
        { currentPassword: OLD_PASSWORD, newPassword: 'short' },
        400,
      ],
      [
        'an unchanged password',
        { currentPassword: GOOD_PASSWORD, newPassword: GOOD_PASSWORD },
        400,
      ],
      [
        'an unknown field',
        {
          currentPassword: OLD_PASSWORD,
          newPassword: GOOD_PASSWORD,
          userId: 'x',
        },
        400,
      ],
    ])('refuses %s and changes nothing', async (_name, body, status) => {
      const res = await post('password/change', body, asSession(session()));
      expect(res.status).toBe(status);
      expect(h.admin.setCalls).toHaveLength(0);
      expect(h.effects.portalRevoked).toHaveLength(0);
    });
  });

  describe('disabled runtime', () => {
    it('answers 503 on every ceremony route with private no-store headers', async () => {
      enabled = false;
      const handle = session();
      const responses = [
        await post('recovery/request', { email: 'teacher@school.example' }),
        await post('recovery/complete', {
          token: 'k1.' + 'A'.repeat(43),
          password: GOOD_PASSWORD,
        }),
        await post('setup/complete', {
          token: 'k1.' + 'A'.repeat(43),
          password: GOOD_PASSWORD,
        }),
        await post('reauth', { password: OLD_PASSWORD }, asSession(handle)),
        await post(
          'password/change',
          { currentPassword: OLD_PASSWORD, newPassword: GOOD_PASSWORD },
          asSession(handle),
        ),
      ];
      for (const res of responses) {
        expect(res.status).toBe(503);
        expect(codeOf(res)).toBe('CEREMONY_UNAVAILABLE');
        expect(res.headers['cache-control']).toBe('private, no-store');
      }
      expect(h.capture.messages).toHaveLength(0);
    });
  });

  it('computes link lifetimes from an injected clock', async () => {
    const service = new BffCeremonyService(
      { components: h.components } as never,
      app.get(BffWebSessionService),
      h.mail,
      () => 1_900_000_000_000,
    );
    const headers: Record<string, string> = {
      origin: PORTAL_ORIGIN,
      'sec-fetch-site': 'same-origin',
      'sec-fetch-mode': 'cors',
      'sec-fetch-dest': 'empty',
      'content-type': 'application/json',
    };
    await service.requestRecovery(
      {
        method: 'POST',
        headers,
        rawHeaders: Object.entries(headers).flat(),
      } as never,
      { set: jest.fn(), append: jest.fn() },
      { email: 'teacher@school.example' },
    );
    expect(h.store.rows[0].expiresAt).toBe(1_900_000_000_000 + 30 * 60_000);
  });

  it('declares its throttle budgets on every route', () => {
    const budget = (name: keyof BffCeremonyController) =>
      Reflect.getMetadata(
        'THROTTLER:LIMITlong',
        BffCeremonyController.prototype[name] as object,
      ) as number;
    expect(budget('requestRecovery')).toBe(5);
    expect(budget('completeRecovery')).toBe(10);
    expect(budget('completeSetup')).toBe(10);
    expect(budget('reauth')).toBe(5);
    expect(budget('changePassword')).toBe(5);
  });
});
