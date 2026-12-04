import {
  CanActivate,
  ExecutionContext,
  INestApplication,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import * as jwt from 'jsonwebtoken';
import request = require('supertest');
import { MfaPolicyGuard } from '../auth/mfa-policy.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { Security2faController } from './security-2fa.controller';
import { Security2faService } from './security-2fa.service';
import { SecurityService } from './security.service';

const JWT_SECRET = 'mfa-mutation-path-secret';
const SUPABASE_URL = 'https://mfa-mutation-path.supabase.co';

class TestSupabaseGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    context.switchToHttp().getRequest().user = {
      sub: 'user-1',
      tenant_id: 'tenant-1',
      sessionId: 'password-only-session',
    };
    return true;
  }
}

describe('MFA mutation HTTP guard path', () => {
  let app: INestApplication;
  // FR-014: MfaPolicyGuard reads ONE request authorization snapshot built
  // from these live reads; FR-004: the only MFA proof is the provider-session
  // elevation row (auth_mfa_elevations, read through $queryRaw).
  const prisma = {
    profiles: {
      findUnique: jest.fn(),
    },
    tenants: { findUnique: jest.fn(), findFirst: jest.fn() },
    public_users: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    organizations: { findFirst: jest.fn() },
    access_grants: { findMany: async () => [] },
    access_grant_revocations: { findMany: async () => [] },
    tenant_security_settings: {
      findUnique: jest.fn(),
    },
    user_mfa: {
      findFirst: jest.fn(),
    },
    user_sessions: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    $queryRaw: jest.fn(),
  };
  const twoFactor = {
    enable: jest.fn().mockResolvedValue({ enabled: true }),
    regenerateBackupCodes: jest.fn().mockResolvedValue({ codes: ['new-code'] }),
    disable: jest.fn().mockResolvedValue({ success: true }),
  };
  const security = { disableMFA: jest.fn().mockResolvedValue(undefined) };

  beforeAll(async () => {
    process.env.SUPABASE_JWT_SECRET = JWT_SECRET;
    process.env.AUTH_JWKS_VALIDATION = 'dual'; // F4: explicit legacy HS256 opt-in
    process.env.SUPABASE_URL = SUPABASE_URL;
    const module = await Test.createTestingModule({
      controllers: [Security2faController],
      providers: [
        SupabaseGuard,
        RolesGuard,
        { provide: PrismaService, useValue: prisma },
        { provide: Security2faService, useValue: twoFactor },
        { provide: SecurityService, useValue: security },
        { provide: APP_GUARD, useClass: MfaPolicyGuard },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useClass(TestSupabaseGuard)
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    delete process.env.SUPABASE_JWT_SECRET;
    delete process.env.SUPABASE_URL;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-1',
      organization_id: null,
      status: 'active',
      updated_at: null,
      must_change_password: false,
    });
    const tenant = {
      status: 'active',
      is_active: true,
      subscription_status: 'active',
    };
    prisma.tenants.findUnique.mockResolvedValue(tenant);
    prisma.tenants.findFirst.mockResolvedValue(tenant);
    prisma.public_users.findFirst.mockResolvedValue({
      status: 'active',
      deleted_at: null,
      tenant_id: 'tenant-1',
    });
    prisma.user_roles.findMany.mockResolvedValue([]);
    prisma.organizations.findFirst.mockResolvedValue(null);
    prisma.tenant_security_settings.findUnique.mockResolvedValue({
      require_mfa: false,
    });
    prisma.user_sessions.findFirst.mockResolvedValue(null);
    prisma.user_sessions.findMany.mockResolvedValue([]);
    // No elevation for this provider session: password-only bearer.
    prisma.$queryRaw.mockResolvedValue([]);
    twoFactor.enable.mockResolvedValue({ enabled: true });
    twoFactor.regenerateBackupCodes.mockResolvedValue({ codes: ['new-code'] });
    twoFactor.disable.mockResolvedValue({ success: true });
    security.disableMFA.mockResolvedValue(undefined);
  });

  const bearer = () =>
    jwt.sign(
      {
        sub: 'user-1',
        role: 'authenticated',
        aud: 'authenticated',
        iss: `${SUPABASE_URL}/auth/v1`,
        session_id: 'password-only-session',
      },
      JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '1h' },
    );

  it('blocks a password-only bearer from replacing a verified factor', async () => {
    prisma.user_mfa.findFirst.mockResolvedValue({
      id: 'factor-1',
      verified_at: new Date('2026-07-01T00:00:00.000Z'),
    });

    await request(app.getHttpServer())
      .post('/security/2fa/enable')
      .set('Authorization', `Bearer ${bearer()}`)
      .expect(403);

    expect(twoFactor.enable).not.toHaveBeenCalled();
  });

  // Feature 05 FR-004 (BP-IDENTITY-MFA-001): `first-enrollment` no longer
  // bypasses proof. BrightPath cannot see provider factor state per request,
  // so even a caller with no BrightPath factor row needs the current session's
  // provider elevation; enrolment itself is provider-owned (@AllowWithoutMfa).
  it('no longer lets a password-only bearer use the first-enrollment bypass', async () => {
    prisma.user_mfa.findFirst.mockResolvedValue(null);

    await request(app.getHttpServer())
      .post('/security/2fa/enable')
      .set('Authorization', `Bearer ${bearer()}`)
      .expect(403);

    expect(twoFactor.enable).not.toHaveBeenCalled();
  });

  // FR-004: the provider-session elevation written by /auth/mfa/challenge for
  // THIS session is the proof, so MfaPolicyGuard no longer answers 403. FR-012
  // (BP-BLUEPRINT-0148-R02): the legacy BrightPath TOTP seed write itself stays
  // denied by LegacyCredentialWriteGuard with RELEASE.OPERATION.DISABLED;
  // provider-owned factors are rotated through /auth/mfa/*.
  it('passes the proof check after this exact session completes MFA, then refuses the legacy seed write', async () => {
    prisma.$queryRaw.mockResolvedValue([
      {
        factor_id: 'factor-1',
        elevated_at: new Date('2026-07-02T00:00:00.000Z'),
        principal_epoch: 1,
      },
    ]);

    const res = await request(app.getHttpServer())
      .post('/security/2fa/enable')
      .set('Authorization', `Bearer ${bearer()}`)
      .expect(404);

    expect(JSON.stringify(res.body)).toContain('RELEASE.OPERATION.DISABLED');
    expect(twoFactor.enable).not.toHaveBeenCalled();
  });

  it('blocks a password-only bearer from invalidating recovery codes', async () => {
    prisma.user_mfa.findFirst.mockResolvedValue({
      id: 'factor-1',
      verified_at: new Date('2026-07-01T00:00:00.000Z'),
    });

    await request(app.getHttpServer())
      .post('/security/2fa/regenerate-backup-codes')
      .set('Authorization', `Bearer ${bearer()}`)
      .expect(403);

    expect(twoFactor.regenerateBackupCodes).not.toHaveBeenCalled();
  });

  it('blocks disabling first so rotation cannot bypass the proof check', async () => {
    prisma.user_mfa.findFirst.mockResolvedValue({
      id: 'factor-1',
      verified_at: new Date('2026-07-01T00:00:00.000Z'),
    });

    await request(app.getHttpServer())
      .post('/security/2fa/disable')
      .set('Authorization', `Bearer ${bearer()}`)
      .expect(403);

    expect(twoFactor.disable).not.toHaveBeenCalled();
    expect(security.disableMFA).not.toHaveBeenCalled();
  });
});
