import express from 'express';
import request = require('supertest');
import { loadBffConfig } from './bff-config.helper';
import { createBffWebSessionRuntime } from './bff-web-session.runtime';
import { signIn, type BffPrincipal } from './bff-web-session.response';

/** ADR-007 §7: the authorized fallback preserves the existing opaque answer. */
describe('pending-school fallback keeps the sign-in response opaque', () => {
  const handle = `v1.${Buffer.alloc(32, 4).toString('base64url')}`;
  const env = {
    BFF_WEB_SESSION_ENABLED: 'true',
    BFF_SESSION_ACTIVE_KEY_ID: 'v1',
    BFF_SESSION_KEYS: 'v1',
    BFF_HANDLE_KEY_V1: Buffer.alloc(32, 1).toString('base64url'),
    BFF_ENCRYPTION_KEY_V1: Buffer.alloc(32, 2).toString('base64url'),
    BFF_SUBJECT_REFERENCE_KEY: Buffer.alloc(32, 3).toString('base64url'),
    BFF_IDLE_TIMEOUT_SECONDS: '900',
    BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
    BFF_PORTAL_ORIGIN: 'https://portal.example.test',
    BFF_LOGIN_ATTEMPT_SECONDS: '30',
    BFF_REFRESH_ATTEMPT_SECONDS: '30',
    BFF_PROVIDER_TIMEOUT_MS: '10000',
    SUPABASE_INTERNAL_URL: 'https://identity.example.test',
    SUPABASE_URL: 'https://identity.example.test',
    SUPABASE_ANON_KEY: 'test-key-1',
  };

  it.each([
    ['school A pending', 'tenant-a', 'pending'],
    ['school B active', 'tenant-b', 'active'],
    ['tenant-less operator', null, undefined],
  ])(
    '%s exposes neither its own nor another school state',
    async (_label, tenantId, tenantStatus) => {
      const db = { $queryRaw: jest.fn() };
      const runtime = createBffWebSessionRuntime(loadBffConfig(env), env, db, {
        validateProviderAccessToken: jest.fn(),
        applyBrowserSupportElevation: jest.fn(),
      });
      if (!runtime) throw new Error('fixture runtime must be enabled');
      const principal: BffPrincipal = {
        sub: 'account-1',
        userId: 'account-1',
        email: 'admin@school.test',
        role: 'authenticated',
        tenant_id: tenantId,
        tenant_lifecycle: undefined,
        mustChangePassword: false,
        sessionId: null,
        iat: undefined,
        exp: undefined,
        amr: [],
        appMetadata: {},
        userMetadata: {},
        actorSub: undefined,
        impersonationSessionId: undefined,
      };
      // Private input is deliberately richer than the response, including a foreign state.
      const privatePrincipal = {
        ...principal,
        tenantStatus,
        foreignSchool: { tenantId: 'other-tenant', status: 'restricted' },
      };
      const passwordLogin = jest
        .spyOn(runtime.lifecycle, 'passwordLogin')
        .mockResolvedValue({
          handle,
          binding: {
            userId: 'account-1',
            tenantId,
            scope: tenantId ? 'tenant' : 'identity',
            sessionId: 'session-1',
            generation: 0,
          },
          principal: privatePrincipal,
          absoluteExpiresAt: new Date(Date.now() + 3_600_000),
        });
      const app = express();
      app.use(express.json());
      app.post('/login', async (req, res) =>
        res.json(await signIn(runtime, req.body, res)),
      );
      const response = await request(app)
        .post('/login')
        .send({ email: 'admin@school.test', password: 'test-password-1' });
      expect(response.status).toBe(200);
      expect(Object.keys(response.body).sort()).toEqual([
        'csrfToken',
        'subjectReference',
      ]);
      expect(response.body).toEqual({
        subjectReference: runtime.subjectReference.of(principal.userId),
        csrfToken: runtime.policy.csrfToken(handle),
      });
      expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
      expect(passwordLogin).toHaveBeenCalledWith(
        'admin@school.test',
        'test-password-1',
      );
      expect(db.$queryRaw).not.toHaveBeenCalled();
    },
  );
});
