/**
 * Auth Flow Integration Tests
 *
 * Verifies the authentication contract that all surfaces (web portal, Flutter
 * native app) depend on:
 *   - JWT issuance and claim structure
 *   - 401 rejection for missing or expired tokens
 *   - Rate limiting (429) after the configured burst threshold
 *
 * Strategy:
 *   - Build a minimal NestJS TestingModule (no real DB / Supabase needed)
 *   - Use supertest to drive HTTP requests against the running NestJS app
 *   - The SupabaseStrategy uses passport-jwt; we sign test tokens with the
 *     same secret the strategy is initialised with so they validate correctly
 *   - Guards and Prisma calls that would need a real DB are mocked at the
 *     module level
 *   - Rate-limit tests use their own isolated app instance with tight limits
 *     to avoid interfering with other tests
 */

import { Test, TestingModule } from '@nestjs/testing';
import {
  INestApplication,
  ValidationPipe,
  BadRequestException,
} from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule } from '@nestjs/config';
import request = require('supertest');
import * as jwt from 'jsonwebtoken';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { AuthController } from './auth.controller';
import { AuthDevController } from './auth-dev.controller';
import { AuthIdentityController } from './auth-identity.controller';
import { AuthUsernameController } from './auth-username.controller';
import { AuthImpersonationController } from './auth-impersonation.controller';
import { ImpersonationService } from './impersonation.service';
import { ImpersonationAuditService } from './impersonation-audit.service';
import { SupabaseStrategy } from './supabase.strategy';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { Reflector } from '@nestjs/core';
import { SecurityService } from '../security/security.service';

// ── Constants ──────────────────────────────────────────────────────────────

const JWT_SECRET = 'integration-test-secret';
// Pinned project URL so the strategy's issuer check is deterministic and does
// not depend on whatever SUPABASE_URL the developer's local .env carries.
const TEST_SUPABASE_URL = 'https://integration.supabase.co';
const TEST_ISSUER = `${TEST_SUPABASE_URL}/auth/v1`;

// Helper: sign a valid test JWT using the same secret the strategy uses
function signTestToken(
  payload: Record<string, unknown> = {},
  options: jwt.SignOptions = {},
): string {
  return jwt.sign(
    {
      sub: 'user-test-001',
      email: 'test@example.com',
      role: 'authenticated',
      session_id: 'integration-session-001',
      // Real Supabase access tokens carry aud "authenticated" and an issuer of
      // "<project-url>/auth/v1"; the strategy now enforces both, so fixtures
      // must include them to mirror reality.
      aud: 'authenticated',
      iss: TEST_ISSUER,
      ...payload,
    },
    JWT_SECRET,
    { expiresIn: '1h', ...options },
  );
}

function rawSqlText(call: unknown[]): string {
  const first = call[0] as
    { strings?: readonly string[] } | readonly string[] | undefined;
  if (first && 'strings' in first && Array.isArray(first.strings)) {
    return first.strings.join(' ');
  }
  return Array.isArray(first) ? first.join(' ') : String(first ?? '');
}

function rawSqlValues(call: unknown[]): unknown[] {
  const first = call[0] as { values?: readonly unknown[] } | undefined;
  return first && Array.isArray(first.values)
    ? [...first.values]
    : call.slice(1);
}

function reauthPersistenceCalls(executeRaw: jest.Mock): unknown[][] {
  return executeRaw.mock.calls.filter((call: unknown[]) => {
    const sql = rawSqlText(call);
    return (
      sql.includes('session_reauth_proofs') || sql.includes('last_reauth_at')
    );
  });
}

// ── Factory to build an app instance with configurable throttle limits ─────

async function buildApp(
  prismaOverride: Record<string, jest.Mock>,
  throttleLimits: { short: number; medium: number; long: number } = {
    short: 200,
    medium: 500,
    long: 1000,
  },
): Promise<INestApplication> {
  process.env.SUPABASE_JWT_SECRET = JWT_SECRET;
  process.env.AUTH_JWKS_VALIDATION = 'dual'; // F4: explicit legacy HS256 opt-in
  // Pin the project URL before the strategy is constructed so its issuer check
  // matches the iss claim baked into signTestToken().
  process.env.SUPABASE_URL = TEST_SUPABASE_URL;

  const module: TestingModule = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true }),
      PassportModule.register({ defaultStrategy: 'jwt' }),
      ThrottlerModule.forRoot([
        { name: 'short', ttl: 1000, limit: throttleLimits.short },
        { name: 'medium', ttl: 10000, limit: throttleLimits.medium },
        { name: 'long', ttl: 60000, limit: throttleLimits.long },
      ]),
    ],
    controllers: [
      AuthController,
      AuthDevController,
      AuthIdentityController,
      AuthUsernameController,
      AuthImpersonationController,
    ],
    providers: [
      SupabaseStrategy,
      SupabaseGuard,
      RolesGuard,
      Reflector,
      ImpersonationService,
      ImpersonationAuditService,
      { provide: PrismaService, useValue: prismaOverride },
      {
        provide: SecurityService,
        useValue: {
          recordLoginAttempt: jest.fn(),
          checkAndLockAccount: jest.fn(),
        },
      },
      { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
      { provide: APP_GUARD, useClass: ThrottlerGuard },
    ],
  }).compile();

  const app = module.createNestApplication();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) =>
        new BadRequestException({
          message: 'Validation failed',
          errors: errors.map((e) => ({
            field: e.property,
            constraints: e.constraints,
          })),
        }),
    }),
  );

  app.setGlobalPrefix('api/v1');
  await app.init();
  return app;
}

// ── Main test suite (generous throttle limits — never hit during normal tests)

/**
 * PENDING-MIGRATION-COVERAGE: session_reauth_proofs @ 20260817012200_session_bound_reauth_proofs.sql
 * INV-CONTRACT-008 / INV-VERIFY-023: the replay simulation models the desired
 * post-migration contract; it does not prove step-up works in production.
 */
describe('Auth flow integration (contract tests)', () => {
  let app: INestApplication;
  let mockPrisma: Record<string, jest.Mock>;

  beforeAll(async () => {
    mockPrisma = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          // Hybrid fixture: permission checks consume the top-level role while
          // GET /auth/roles consumes the atomic JSON authority snapshot.
          role: 'admin',
          role_rows: [
            {
              role: 'admin',
              tenant_id: 'tenant-001',
              organization_id: null,
              department: null,
              title: null,
            },
          ],
          profile_rows: [
            {
              tenant_id: 'tenant-001',
              organization_id: null,
              school_id: null,
            },
          ],
          family_rows: [],
        },
      ]),
      // The strategy refuses a decommissioned tenant now
      // (auth/tenant-active.guard.ts); these contract tests run as an active one.
      tenants: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ status: 'active', is_active: true }),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
      // The re-auth path claims its nonce inside prisma.$transaction(cb) so the
      // claim and the audit write cannot half-commit. Without $transaction here
      // the controller threw "prisma.$transaction is not a function" and every
      // step-up returned 500 — which this contract test could not distinguish
      // from a genuine auth rejection until it asserted the 201.
      // tx.$executeRaw is the SAME jest fn as prisma.$executeRaw so the
      // call-count and once-value assertions below span both.
      $transaction: jest.fn((cb: (tx: unknown) => unknown) =>
        typeof cb === 'function'
          ? cb({
              $executeRaw: mockPrisma.$executeRaw,
              $queryRaw: mockPrisma.$queryRaw,
            })
          : Promise.resolve([]),
      ),
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', tenant_id: 'tenant-001' }]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      // SupabaseStrategy.validate() now fails closed if the profile lookup
      // errors, so the mock must resolve an active profile for tokens to auth.
      profiles: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ tenant_id: 'tenant-001', status: 'active' }),
        update: jest.fn().mockResolvedValue({}),
      },
      user_sessions: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
      },
      // FR-014: the request snapshot also reads the tenant MFA policy, the
      // leaf school and the public user of the authenticated subject.
      access_grants: { findMany: jest.fn().mockResolvedValue([]) },
      access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
      tenant_security_settings: {
        findUnique: jest.fn().mockResolvedValue({ require_mfa: false }),
      },
      organizations: { findFirst: jest.fn().mockResolvedValue(null) },
      // SupabaseGuard admits a tenant session only after the archive
      // lifecycle check; no transition means a live, unarchived tenant.
      tenant_lifecycle_transitions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      public_users: {
        findFirst: jest.fn().mockResolvedValue({
          status: 'active',
          deleted_at: null,
          tenant_id: 'tenant-001',
        }),
      },
    };

    // Very high limits — these tests should never hit the rate limit
    app = await buildApp(mockPrisma, { short: 200, medium: 500, long: 1000 });
  });

  afterAll(async () => {
    await app.close();
    delete process.env.SUPABASE_JWT_SECRET;
    delete process.env.SUPABASE_URL;
  });

  afterEach(() => {
    jest.clearAllMocks();
    // Re-prime mocks after clearAllMocks removes the mock implementations
    mockPrisma.$queryRaw.mockResolvedValue([
      {
        role: 'admin',
        role_rows: [
          {
            role: 'admin',
            tenant_id: 'tenant-001',
            organization_id: null,
            department: null,
            title: null,
          },
        ],
        profile_rows: [
          {
            tenant_id: 'tenant-001',
            organization_id: null,
            school_id: null,
          },
        ],
        family_rows: [],
      },
    ]);
    mockPrisma.$executeRaw.mockResolvedValue(1);
    (
      mockPrisma.user_roles as Record<string, jest.Mock>
    ).findMany.mockResolvedValue([{ role: 'admin', tenant_id: 'tenant-001' }]);
    (
      mockPrisma.user_roles as Record<string, jest.Mock>
    ).findFirst.mockResolvedValue(null);
    (
      mockPrisma.profiles as Record<string, jest.Mock>
    ).findUnique.mockResolvedValue({
      tenant_id: 'tenant-001',
      status: 'active',
    });
    (mockPrisma.profiles as Record<string, jest.Mock>).update.mockResolvedValue(
      {},
    );
    (
      mockPrisma.user_sessions as Record<string, jest.Mock>
    ).findMany.mockResolvedValue([]);
    (
      mockPrisma.user_sessions as Record<string, jest.Mock>
    ).updateMany.mockResolvedValue({ count: 0 });
    (
      mockPrisma.user_sessions as Record<string, jest.Mock>
    ).findFirst.mockResolvedValue(null);
    (
      mockPrisma.user_sessions as Record<string, jest.Mock>
    ).create.mockResolvedValue({});
  });

  // ── 1. Protected endpoint rejects missing token ──────────────────────────

  describe('POST /api/v1/auth/roles — auth guard enforcement', () => {
    it('returns 401 when Authorization header is absent', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/roles')
        .expect(401);

      // Contract: error responses always have { success: false, error: { code, message } }
      expect(res.body.success).toBe(false);
      expect(res.body.error).toBeDefined();
      expect(res.body.error.code).toBeDefined();
    });

    it('returns 401 when Authorization header is malformed (not Bearer)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/roles')
        .set('Authorization', 'Basic dXNlcjpwYXNz')
        .expect(401);

      expect(res.body.success).toBe(false);
    });

    it('returns 401 when Bearer token is a random string (not a JWT)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/roles')
        .set('Authorization', 'Bearer not-a-valid-jwt')
        .expect(401);

      expect(res.body.success).toBe(false);
      expect(res.body.error).toBeDefined();
    });
  });

  // ── 2. Protected endpoint rejects expired token ──────────────────────────

  describe('expired JWT rejection', () => {
    it('returns 401 when JWT has expired', async () => {
      // Sign with a negative expiry so it is immediately expired
      const expiredToken = signTestToken({}, { expiresIn: -1 });

      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/roles')
        .set('Authorization', `Bearer ${expiredToken}`)
        .expect(401);

      expect(res.body.success).toBe(false);
      expect(res.body.error).toBeDefined();
    });
  });

  // ── 3. Valid JWT is accepted and claims flow through ─────────────────────

  describe('valid JWT acceptance', () => {
    it('returns 200 and roles when a valid JWT is presented', async () => {
      const token = signTestToken({ sub: 'user-test-001' });

      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/roles')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      // Contract: success responses are { success: true, data: ... }
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
      // The controller returns { roles: [...] }; the response interceptor wraps it
      expect(res.body.data).toHaveProperty('roles');
      expect(Array.isArray(res.body.data.roles)).toBe(true);
      expect(res.body.data.authorityVersion).toMatch(/^v1:[0-9a-f]{64}$/);
    });

    it('JWT sub claim is available in the controller (roles query uses userId from token)', async () => {
      const userId = 'user-contract-test-42';
      const token = signTestToken({ sub: userId });

      await request(app.getHttpServer())
        .get('/api/v1/auth/roles')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      // The controller queries Prisma using req.user.sub — verify Prisma was called
      expect(mockPrisma.$queryRaw).toHaveBeenCalled();
    });
  });

  describe('step-up proof is bound to Supabase-signed JWT claims', () => {
    it('rejects a valid bearer that has no timestamped password proof', async () => {
      const token = signTestToken({ sub: 'reauth-signed-bare-attacker' });

      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/identity/reauth-signed-bare-attacker/reauth')
        .set('Authorization', `Bearer ${token}`)
        .send({ reauthenticated: true })
        .expect(401);

      expect(res.body).toMatchObject({
        success: false,
        error: {
          message: 'Fresh password re-authentication proof required',
        },
      });
      // SupabaseStrategy records the authenticated device under a per-session
      // advisory lock before the controller runs. That serialization call is
      // not a re-auth proof write.
      expect(reauthPersistenceCalls(mockPrisma.$executeRaw)).toEqual([]);
    });

    it('accepts a recent provider-signed password AMR and records its timestamp [PENDING MIGRATION — NOT DEPLOYED: session_reauth_proofs]', async () => {
      const authenticatedAt = Math.floor(Date.now() / 1000);
      const token = signTestToken({
        sub: 'reauth-signed-valid-user',
        iat: authenticatedAt,
        amr: [{ method: 'password', timestamp: authenticatedAt }],
      });

      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/identity/reauth-signed-valid-user/reauth')
        .set('Authorization', `Bearer ${token}`)
        .send({})
        .expect(201);

      expect(res.body).toMatchObject({
        success: true,
        message: 'Re-authentication recorded',
      });
      const claim = mockPrisma.$executeRaw.mock.calls.find((call: unknown[]) =>
        rawSqlText(call).includes('session_reauth_proofs'),
      );
      expect(claim).toBeDefined();
      if (!claim) throw new Error('re-auth claim SQL was not executed');
      expect(rawSqlValues(claim)).toContain('reauth-signed-valid-user');
      expect(rawSqlValues(claim)).toContain('tenant-001');
      expect(rawSqlValues(claim)).not.toContain('ignored-signed-path-user');
      expect(rawSqlValues(claim)).toContainEqual(
        new Date(authenticatedAt * 1000),
      );
    });

    it('rejects a provider-signed token whose password event is stale', async () => {
      const issuedAt = Math.floor(Date.now() / 1000);
      const token = signTestToken({
        sub: 'reauth-signed-stale-user',
        iat: issuedAt,
        amr: [{ method: 'password', timestamp: issuedAt - 300 }],
      });

      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/identity/reauth-signed-stale-user/reauth')
        .set('Authorization', `Bearer ${token}`)
        .send({})
        .expect(401);

      expect(res.body).toMatchObject({
        success: false,
        error: { message: 'Re-authentication proof is stale' },
      });
      expect(reauthPersistenceCalls(mockPrisma.$executeRaw)).toEqual([]);
    });

    it('rejects replay of the same signed password event [PENDING MIGRATION — NOT DEPLOYED: session_reauth_proofs]', async () => {
      const authenticatedAt = Math.floor(Date.now() / 1000);
      const token = signTestToken({
        sub: 'reauth-signed-replay-user',
        iat: authenticatedAt,
        amr: [{ method: 'password', timestamp: authenticatedAt }],
      });
      // A successful step-up now issues TWO statements inside one transaction:
      // it claims the single-use proof, then writes the account-level audit
      // timestamp. A flat mockResolvedValueOnce(1)/Once(0) pair fed the "0" to
      // the audit write instead of the replay's claim, so the replay saw the
      // default 1 and was accepted — the exact escape this test exists to
      // catch. Drive the mock off the statement instead of call order.
      let proofClaimed = false;
      mockPrisma.$executeRaw.mockImplementation((...args: unknown[]) => {
        const sql = rawSqlText(args);
        if (!sql.includes('session_reauth_proofs')) return Promise.resolve(1);
        if (proofClaimed) return Promise.resolve(0); // nonce already spent
        proofClaimed = true;
        return Promise.resolve(1);
      });

      const first = await request(app.getHttpServer())
        .post('/api/v1/auth/identity/reauth-signed-replay-user/reauth')
        .set('Authorization', `Bearer ${token}`)
        .send({})
        .expect(201);
      const replay = await request(app.getHttpServer())
        .post('/api/v1/auth/identity/reauth-signed-replay-user/reauth')
        .set('Authorization', `Bearer ${token}`)
        .send({})
        .expect(401);

      expect(first.body).toEqual({
        success: true,
        message: 'Re-authentication recorded',
      });
      expect(replay.body).toMatchObject({
        success: false,
        error: { message: 'Re-authentication proof already used' },
      });
      // The two requests also acquire their device-session locks. Count only
      // the re-auth persistence contract: two claims and one accepted audit.
      const proofCalls = reauthPersistenceCalls(mockPrisma.$executeRaw);
      expect(
        proofCalls.filter((call) =>
          rawSqlText(call).includes('session_reauth_proofs'),
        ),
      ).toHaveLength(2);
      expect(
        proofCalls.filter((call) =>
          rawSqlText(call).includes('last_reauth_at'),
        ),
      ).toHaveLength(1);
    });
  });

  // ── 4. Public endpoint is callable without a token ───────────────────────

  describe('public endpoint (no auth required)', () => {
    it('POST /api/v1/auth/username/lookup-email is accessible without a token', async () => {
      // This endpoint is decorated with @Public()
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/username/lookup-email')
        .send({ username: 'someuser' });

      // 200 or any application-level response (not 401) means the guard passed
      expect(res.status).not.toBe(401);
    });
  });

  // ── 5. Response envelope contract ────────────────────────────────────────

  describe('response envelope', () => {
    it('successful responses always include { success: true, data, meta }', async () => {
      const token = signTestToken();

      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/roles')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.body).toMatchObject({
        success: true,
        data: expect.anything(),
      });
      expect(res.body.meta).toBeDefined();
      expect(typeof res.body.meta.timestamp).toBe('string');
    });

    it('error responses always include { success: false, error: { code, message } }', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/roles')
        // No token — guaranteed 401
        .expect(401);

      expect(res.body).toMatchObject({
        success: false,
        error: {
          code: expect.any(String),
          message: expect.any(String),
        },
      });
    });
  });
});

// ── Rate limiting suite — isolated app with tight limits ───────────────────
// Isolated in its own describe + beforeAll/afterAll so it does NOT share the
// throttle state with the auth tests above.

describe('Auth rate limiting enforcement (isolated throttle limits)', () => {
  let rateLimitApp: INestApplication;

  beforeAll(async () => {
    const prisma: Record<string, jest.Mock> = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      tenants: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ status: 'active', is_active: true }),
      } as never,
      $executeRaw: jest.fn().mockResolvedValue(0),
      $transaction: jest.fn((cb: (tx: unknown) => unknown) =>
        typeof cb === 'function'
          ? cb({ $executeRaw: prisma.$executeRaw, $queryRaw: prisma.$queryRaw })
          : Promise.resolve([]),
      ),
      user_roles: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      profiles: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ tenant_id: 'tenant-001', status: 'active' }),
        update: jest.fn().mockResolvedValue({}),
      },
    };

    // Very tight limits: 3 requests per second burst, 5 per minute
    rateLimitApp = await buildApp(prisma, { short: 3, medium: 10, long: 15 });
  });

  afterAll(async () => {
    await rateLimitApp.close();
  });

  it('POST /api/v1/auth/username/validate returns 429 after burst threshold is reached', async () => {
    const responses: number[] = [];

    // 6 rapid requests — exceeds the burst limit of 3/sec
    for (let i = 0; i < 6; i++) {
      const res = await request(rateLimitApp.getHttpServer())
        .post('/api/v1/auth/username/validate')
        .set('Authorization', `Bearer ${signTestToken()}`)
        .send({ username: 'testuser' });
      responses.push(res.status);
    }

    // At least one request should have been rate-limited
    expect(responses).toContain(429);
  });

  it('429 response body matches the standard error format { success: false, error }', async () => {
    // Fire requests until we hit a 429 (should happen quickly given limit: 3)
    let rateLimitedBody: Record<string, unknown> | null = null;

    for (let i = 0; i < 10; i++) {
      const res = await request(rateLimitApp.getHttpServer())
        .post('/api/v1/auth/username/validate')
        .set('Authorization', `Bearer ${signTestToken()}`)
        .send({ username: 'anotheruser' });

      if (res.status === 429) {
        rateLimitedBody = res.body as Record<string, unknown>;
        break;
      }
    }

    // We should have hit a 429 given the tight limits
    expect(rateLimitedBody).not.toBeNull();
    if (rateLimitedBody) {
      expect(rateLimitedBody.success).toBe(false);
    }
  });
});

// ------------------------------------------------- BPA-SESSION-CUSTODY D4
import {
  readFileSync as read34,
  readdirSync as list34,
  statSync as stat34,
} from 'node:fs';
import { join as join34 } from 'node:path';
import { scanSourcesForRetiredFields as scan34 } from '../common/session-custody/legacy-credential-scan.helper';
import {
  evaluateRetirementRehearsal as rehearse34,
  REHEARSAL_STEPS as STEPS34,
} from '../common/session-custody/legacy-credential.helper';
import { assertReceiptHasNoSecret as noSecret34 } from '../common/session-custody/evidence-receipt-filter.helper';

describe('BPA-SESSION-CUSTODY D4 legacy credential retirement across the auth journey', () => {
  it('BPA-SESSION-CUSTODY D4 BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001: redacted inventory, rehearsed removal and restore, no secret in receipts', () => {
    const roots = ['auth', 'users', 'staff', 'onboarding'].map((d) =>
      join34(__dirname, '..', d),
    );
    const files: { path: string; content: string }[] = [];
    const walk = (dir: string) => {
      let names: string[] = [];
      try {
        names = list34(dir);
      } catch {
        return;
      }
      for (const n of names) {
        const p = join34(dir, n);
        if (stat34(p).isDirectory()) walk(p);
        else if (p.endsWith('.ts'))
          files.push({
            path: p.replace(/\\/g, '/'),
            content: read34(p, 'utf8'),
          });
      }
    };
    roots.forEach(walk);
    expect(files.length).toBeGreaterThan(0);
    expect(scan34(files)).toEqual([]);
    const canary = 'd4-canary-JBSWY3DPEHPK3PXP';
    const steps = STEPS34.map((step) => ({
      step,
      completed_at: '2026-11-10T00:00:00.000Z',
      artifact_digest: `sha256:${'d'.repeat(64)}`,
    }));
    expect(rehearse34(steps, [canary]).ok).toBe(true);
    expect(() => noSecret34({ restore_log: canary }, [canary])).toThrow();
  });
});
