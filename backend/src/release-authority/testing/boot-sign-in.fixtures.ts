/** TEST ONLY: real BFF custody on the isolated release-authority PGlite database.
 * The password provider and its token validator are explicit doubles. No hosted
 * account, provider token or real operator grant is represented by this fixture.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from 'pg';
import { UnauthorizedException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import { BffSessionCrypto } from '../../auth/bff-session-crypto.helper';
import { BffSessionStore } from '../../auth/bff-session.store';
import { BffSessionAuthenticator } from '../../auth/bff-session-authenticator';
import { BffSessionLifecycle } from '../../auth/bff-session-lifecycle.helper';
import { BffHttpPolicy } from '../../auth/bff-http-policy.helper';
import { BffSubjectReference } from '../../auth/bff-subject-reference.helper';
import type { BffWebSessionRuntime } from '../../auth/bff-web-session.runtime';
import type { LivePrincipal } from '../../auth/web-ceremonies/ceremony-session.helper';

export const OPERATOR = '20000000-0000-4000-8000-000000000001';
export const EMAIL = 'operator@practice.example';
export const PASSWORD = 'practice-sign-in-canary';
export const ORIGIN = 'https://portal.brightpath.example';
export const BROWSER = {
  Origin: ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};

export async function prepareSignInDatabase() {
  // startReleaseAuthorityDb installed this loopback URL, never a configured host.
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (url.hostname !== '127.0.0.1' || url.pathname !== '/postgres')
    throw new Error('Isolated release-authority database required');
  const client = new Client({ connectionString: url.href });
  await client.connect();
  try {
    await client.query(`ALTER TABLE auth.users ADD COLUMN email text,
      ADD COLUMN deleted_at timestamptz, ADD COLUMN is_anonymous boolean DEFAULT false,
      ADD COLUMN is_sso_user boolean DEFAULT false;
      CREATE TABLE public.release_control_state (id integer PRIMARY KEY,
        emergency_disabled boolean NOT NULL DEFAULT false);`);
    await client.query(
      readFileSync(
        join(
          __dirname,
          '../../../../supabase/migrations/20260906020000_durable_bff_sessions.sql',
        ),
        'utf8',
      ),
    );
  } finally {
    await client.end();
  }
}

export async function provisionOperatorFixture(prisma: PrismaService) {
  // Deliberately AFTER empty-only installation: account creation is not boot.
  await prisma.$executeRaw`INSERT INTO auth.users (id, email) VALUES (${OPERATOR}::uuid, ${EMAIL})`;
  await prisma.$executeRaw`INSERT INTO public.profiles (id, status) VALUES (${OPERATOR}::uuid, 'active')`;
}

export function signInRuntime(prisma: PrismaService) {
  const crypto = new BffSessionCrypto('test1', [
    {
      id: 'test1',
      handleKey: Buffer.alloc(32, 19),
      encryptionKey: Buffer.alloc(32, 27),
    },
  ]);
  const store = new BffSessionStore(prisma, crypto);
  const provider = {
    password: jest.fn((email: string, password: string) => {
      if (email !== EMAIL || password !== PASSWORD)
        return Promise.reject(new UnauthorizedException());
      return Promise.resolve({
        accessToken: 'practice-access-canary',
        refreshToken: 'practice-refresh-canary',
      });
    }),
    refresh: jest.fn(() =>
      Promise.reject(new Error('Refresh outside this fixture')),
    ),
  };
  const strategy = {
    validateProviderAccessToken: jest.fn((token: string) => {
      if (token !== 'practice-access-canary')
        return Promise.reject(new UnauthorizedException());
      const principal: LivePrincipal = {
        sub: OPERATOR,
        userId: OPERATOR,
        email: EMAIL,
        role: 'authenticated',
        tenant_id: null,
        tenant_lifecycle: undefined,
        mustChangePassword: false,
        sessionId: '20000000-0000-4000-8000-000000000002',
        iat: undefined,
        exp: undefined,
        amr: undefined,
        appMetadata: {},
        userMetadata: {},
        actorSub: undefined,
        impersonationSessionId: undefined,
      };
      return Promise.resolve(principal);
    }),
  };
  const authenticator = new BffSessionAuthenticator(store, strategy);
  const runtime: BffWebSessionRuntime = {
    policy: new BffHttpPolicy(ORIGIN, 3600, crypto),
    authenticator,
    idleMs: 900_000,
    subjectReference: BffSubjectReference.fromEnv({
      BFF_SUBJECT_REFERENCE_KEY: Buffer.alloc(32, 41).toString('base64url'),
    }),
    lifecycle: new BffSessionLifecycle(
      prisma,
      store,
      provider,
      strategy,
      authenticator,
      {
        idleMs: 900_000,
        absoluteMs: 3_600_000,
        loginAttemptMs: 60_000,
        refreshAttemptMs: 30_000,
      },
    ),
  };
  return { runtime, store, provider, strategy };
}
