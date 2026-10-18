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
import { deriveAppliedMfaFactorVersion } from '../auth/user-mfa-version-fallback.helper';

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
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
    },
    tenant_security_settings: {
      findUnique: jest.fn().mockResolvedValue({ require_mfa: false }),
    },
    user_mfa: {
      findFirst: jest.fn(),
    },
    user_sessions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
  };
  const twoFactor = {
    enable: jest.fn().mockResolvedValue({ enabled: true }),
    regenerateBackupCodes: jest.fn().mockResolvedValue({ codes: ['new-code'] }),
  };
  const security = { disableMFA: jest.fn().mockResolvedValue(undefined) };

  beforeAll(async () => {
    process.env.SUPABASE_JWT_SECRET = JWT_SECRET;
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
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    prisma.tenant_security_settings.findUnique.mockResolvedValue({
      require_mfa: false,
    });
    prisma.user_sessions.findFirst.mockResolvedValue(null);
    twoFactor.enable.mockResolvedValue({ enabled: true });
    twoFactor.regenerateBackupCodes.mockResolvedValue({ codes: ['new-code'] });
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

  it('still allows first enrollment with only the authenticated bearer', async () => {
    prisma.user_mfa.findFirst.mockResolvedValue(null);

    await request(app.getHttpServer())
      .post('/security/2fa/enable')
      .set('Authorization', `Bearer ${bearer()}`)
      .expect(200);

    expect(twoFactor.enable).toHaveBeenCalledWith('user-1');
  });

  it('allows rotation after this exact session completes MFA', async () => {
    const updatedAt = new Date('2026-07-01T00:00:00.000Z');
    const version = deriveAppliedMfaFactorVersion(
      'factor-1',
      'cipher-factor-1',
      updatedAt,
    );
    prisma.user_mfa.findFirst.mockResolvedValue({
      id: 'factor-1',
      secret_encrypted: 'cipher-factor-1',
      verified_at: new Date('2026-07-01T00:00:00.000Z'),
      updated_at: updatedAt,
    });
    prisma.user_sessions.findFirst.mockResolvedValue({
      device_info: {
        mfa_verified_at: '2026-07-02T00:00:00.000Z',
        mfa_factor_id: 'factor-1',
        mfa_factor_version: version,
      },
    });

    await request(app.getHttpServer())
      .post('/security/2fa/enable')
      .set('Authorization', `Bearer ${bearer()}`)
      .expect(200);

    expect(twoFactor.enable).toHaveBeenCalledWith('user-1');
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

    expect(security.disableMFA).not.toHaveBeenCalled();
  });
});
