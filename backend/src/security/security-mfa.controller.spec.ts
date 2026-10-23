import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { SecurityMfaController } from './security-mfa.controller';
import { SecurityService } from './security.service';
import { SecurityMfaBackupCodesService } from './security-mfa-backup-codes.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SameTenantUserGuard } from './same-tenant-user.guard';

describe('SecurityMfaController', () => {
  let controller: SecurityMfaController;

  const securityService = {
    getMFAStatus: jest.fn(),
    enableMFA: jest.fn(),
    disableMFA: jest.fn(),
    fetchTrustedDevices: jest.fn(),
  };
  const backupCodes = {
    verifyMfa: jest.fn(),
    regenerate: jest.fn(),
  };
  const prisma = {
    $queryRaw: jest.fn(),
    user_sessions: {
      findFirst: jest.fn().mockResolvedValue(null),
      update: jest.fn(),
      create: jest.fn(),
    },
  };

  const reqFor = (sub: string, tenant_id = 't-1') =>
    ({
      user: {
        sub,
        tenant_id,
        sessionId: `session-${sub}`,
        exp: 1_900_000_000,
      },
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SecurityMfaController],
      providers: [
        { provide: SecurityService, useValue: securityService },
        { provide: SecurityMfaBackupCodesService, useValue: backupCodes },
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SameTenantUserGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(SecurityMfaController);
  });

  afterEach(() => jest.clearAllMocks());

  describe('verifyMfa self-scoping (R5-23)', () => {
    it('allows a caller to verify their OWN MFA without any DB role lookup', async () => {
      backupCodes.verifyMfa.mockResolvedValue({
        valid: true,
        factorProof: {
          factorId: 'factor-self',
          factorVersion: 3,
          verifiedAt: new Date('2026-08-01T00:00:00.000Z'),
        },
      });

      const res = await controller.verifyMfa(
        'u-self',
        { code: '123456' },
        reqFor('u-self'),
      );

      expect(res).toEqual({ valid: true });
      expect(backupCodes.verifyMfa).toHaveBeenCalledWith('u-self', '123456');
      expect(prisma.user_sessions.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          user_id: 'u-self',
          tenant_id: 't-1',
          session_token: 'session-u-self',
          device_info: expect.objectContaining({
            mfa_verified_at: expect.any(String),
            mfa_factor_id: 'factor-self',
            mfa_factor_version: 3,
          }),
          is_active: true,
        }),
      });
      // Self path short-circuits before the user_roles query.
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('REJECTS a low-tier caller verifying ANOTHER tenant-mate user (the brute-force hole)', async () => {
      // Caller is a student/parent/teacher: user_roles returns no admin role.
      prisma.$queryRaw.mockResolvedValue([
        { user_id: 'attacker-student', role: 'student' },
      ]);

      await expect(
        controller.verifyMfa(
          'victim-admin',
          { code: '000000' },
          reqFor('attacker-student'),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      // Crucially, the code was NEVER checked against the victim's account.
      expect(backupCodes.verifyMfa).not.toHaveBeenCalled();
    });

    it('REJECTS a caller with no roles at all verifying another user', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      await expect(
        controller.verifyMfa('other', { code: '1' }, reqFor('nobody')),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(backupCodes.verifyMfa).not.toHaveBeenCalled();
    });

    it('ALLOWS an admin caller to verify another user (legit admin recovery flow)', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { user_id: 'admin-caller', role: 'admin' },
        { user_id: 'some-user', role: 'teacher' },
      ]);
      backupCodes.verifyMfa.mockResolvedValue({ valid: true });

      const res = await controller.verifyMfa(
        'some-user',
        { code: '654321' },
        reqFor('admin-caller'),
      );

      expect(res).toEqual({ valid: true });
      expect(backupCodes.verifyMfa).toHaveBeenCalledWith('some-user', '654321');
    });

    it('REJECTS when req.user is missing a sub and target is another user', async () => {
      prisma.$queryRaw.mockResolvedValue([{ role: 'teacher' }]);

      await expect(
        controller.verifyMfa('victim', { code: '1' }, {
          user: { tenant_id: 't-1' },
        } as unknown as Request),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('passes through a bare in-process call with no req (no HTTP caller to scope)', async () => {
      // Real HTTP traffic always carries req.user (SupabaseGuard); only direct
      // unit-call invocations omit it. Such calls skip self-scoping by design.
      backupCodes.verifyMfa.mockResolvedValue({ valid: false });

      const res = await controller.verifyMfa('any-user', { code: 'x' });

      expect(res).toEqual({ valid: false });
      expect(backupCodes.verifyMfa).toHaveBeenCalledWith('any-user', 'x');
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });
  });

  describe('cross-user MFA role ceiling', () => {
    const adminAndOwnerRoles = [
      { user_id: 'admin-1', role: 'admin' },
      { user_id: 'owner-1', role: 'owner' },
    ];

    it("rejects an ADMIN regenerating an OWNER's backup codes", async () => {
      prisma.$queryRaw.mockResolvedValue(adminAndOwnerRoles);

      await expect(
        controller.regenerateBackupCodes('owner-1', reqFor('admin-1')),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(backupCodes.regenerate).not.toHaveBeenCalled();
    });

    it("rejects an ADMIN disabling an OWNER's MFA", async () => {
      prisma.$queryRaw.mockResolvedValue(adminAndOwnerRoles);

      await expect(
        controller.disableMfa('owner-1', reqFor('admin-1')),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(securityService.disableMFA).not.toHaveBeenCalled();
    });
  });

  it('getMfaStatus forwards the userId', async () => {
    securityService.getMFAStatus.mockResolvedValue({ enabled: false });
    await controller.getMfaStatus('u-1');
    expect(securityService.getMFAStatus).toHaveBeenCalledWith('u-1');
  });

  it('disableMfa forwards the userId', async () => {
    securityService.disableMFA.mockResolvedValue({ success: true });
    await controller.disableMfa('u-1', reqFor('u-1'));
    expect(securityService.disableMFA).toHaveBeenCalledWith('u-1');
  });

  it('regenerateBackupCodes forwards userId + tenant from JWT', async () => {
    backupCodes.regenerate.mockResolvedValue(['code-1']);
    const res = await controller.regenerateBackupCodes('u-1', reqFor('u-1'));
    expect(backupCodes.regenerate).toHaveBeenCalledWith('u-1', 't-1');
    expect(res.backupCodes).toEqual(['code-1']);
  });

  describe('missing tenant is refused, never inserted as a NULL tenant_id row', () => {
    const base: Request = Object.create(null);
    const noTenant: Request = Object.assign(base, { user: { sub: 'u-1' } });

    it('regenerateBackupCodes -> 403 and no regenerate', async () => {
      await expect(
        controller.regenerateBackupCodes('u-1', noTenant),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(backupCodes.regenerate).not.toHaveBeenCalled();
    });

    it('enableMfa -> 403 before any MFA factor is enabled', async () => {
      await expect(
        controller.enableMfa('u-1', { method: 'totp' }, noTenant),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(securityService.enableMFA).not.toHaveBeenCalled();
      expect(backupCodes.regenerate).not.toHaveBeenCalled();
    });
  });
});
