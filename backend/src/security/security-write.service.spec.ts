import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { SecurityWriteService } from './security-write.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * PENDING-MIGRATION-COVERAGE: session_reauth_proofs @ 20260817012200_session_bound_reauth_proofs.sql
 * INV-CONTRACT-008 / INV-VERIFY-023: this Prisma delegate models the desired
 * post-migration contract; it does not prove sensitive writes work in production.
 */
describe('SecurityWriteService', () => {
  let service: SecurityWriteService;

  const prisma = {
    profiles: { findUnique: jest.fn(), findFirst: jest.fn() },
    gate_passes: {
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    tenant_security_settings: { upsert: jest.fn() },
    user_sessions: {
      updateMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
      upsert: jest.fn().mockResolvedValue({}),
    },
    login_attempts: { create: jest.fn(), deleteMany: jest.fn() },
    security_audit_events: {
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    session_reauth_proofs: { findFirst: jest.fn() },
    $transaction: jest.fn(async (operation: unknown) => {
      if (typeof operation === 'function') return operation(prisma);
      return Promise.all(operation as Promise<unknown>[]);
    }),
  };

  const withTenant = () =>
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecurityWriteService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(SecurityWriteService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('processGatePass', () => {
    it('updates a gate pass within the caller tenant (compare-and-set)', async () => {
      withTenant();
      prisma.gate_passes.findFirst
        .mockResolvedValueOnce({ id: 'p-1' }) // existence read
        .mockResolvedValueOnce({ id: 'p-1', status: 'approved' }); // re-read
      prisma.gate_passes.updateMany.mockResolvedValue({ count: 1 });
      const res = await service.processGatePass('u-1', 'p-1', 'approved', 'ok');
      expect(prisma.gate_passes.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'p-1', tenant_id: 't-1', status: 'pending' },
          data: expect.objectContaining({
            status: 'approved',
            approved_by: 'u-1',
            security_notes: 'ok',
          }),
        }),
      );
      expect(res.status).toBe('approved');
    });

    it('throws 409 when the pass is no longer pending (concurrent decision)', async () => {
      withTenant();
      prisma.gate_passes.findFirst.mockResolvedValue({ id: 'p-1' });
      prisma.gate_passes.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.processGatePass('u-1', 'p-1', 'approved'),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('throws Forbidden when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.processGatePass('u-1', 'p-1', 'approved'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.gate_passes.updateMany).not.toHaveBeenCalled();
    });

    it('throws NotFound for a pass outside the tenant', async () => {
      withTenant();
      prisma.gate_passes.findFirst.mockResolvedValue(null);
      await expect(
        service.processGatePass('u-1', 'p-1', 'rejected'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('updateSettings', () => {
    it('upserts tenant settings', async () => {
      withTenant();
      prisma.tenant_security_settings.upsert.mockResolvedValue({});
      const res = await service.updateSettings('u-1', { require_mfa: true });
      expect(prisma.tenant_security_settings.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 't-1' } }),
      );
      expect(res).toEqual({ success: true });
    });

    it('rejects when no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.updateSettings('u-1', { require_mfa: true }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('session writes', () => {
    it('deleteSessions scopes by user after tenant check', async () => {
      withTenant();
      prisma.profiles.findFirst.mockResolvedValue({ id: 'target' });
      prisma.user_sessions.updateMany.mockResolvedValue({ count: 2 });
      await service.deleteSessions('u-1', 'target', ['s-1', 's-2']);
      expect(prisma.user_sessions.updateMany).toHaveBeenCalledWith({
        where: {
          user_id: 'target',
          tenant_id: 't-1',
          id: { in: ['s-1', 's-2'] },
          is_active: true,
        },
        data: { is_active: false, ended_at: expect.any(Date) },
      });
    });

    it('deleteSessions rejects a cross-tenant target', async () => {
      withTenant();
      prisma.profiles.findFirst.mockResolvedValue(null);
      await expect(
        service.deleteSessions('u-1', 'other', ['s-1']),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.user_sessions.updateMany).not.toHaveBeenCalled();
    });

    it('signOutAll terminates all active sessions', async () => {
      withTenant();
      prisma.profiles.findFirst.mockResolvedValue({ id: 'target' });
      prisma.user_sessions.updateMany.mockResolvedValue({ count: 3 });
      await service.signOutAll('u-1', 'target');
      expect(prisma.user_sessions.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          user_id: 'target',
          tenant_id: 't-1',
          is_active: true,
        }),
        data: expect.objectContaining({
          is_active: false,
          ended_at: expect.any(Date),
        }),
      });
      // The cutoff sentinel is UPSERTed on the (user, token) natural key and
      // the token is tenant-scoped, so a repeat sign-out-all is idempotent and
      // cannot clobber the same user's cutoff in a different tenant.
      expect(prisma.user_sessions.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            user_id_session_token: {
              user_id: 'target',
              session_token: '__brightpath_revoke_all__:t-1',
            },
          },
          create: expect.objectContaining({
            user_id: 'target',
            tenant_id: 't-1',
            session_token: '__brightpath_revoke_all__:t-1',
            is_active: false,
          }),
        }),
      );
    });

    it('touchSession only bumps a session the caller owns', async () => {
      prisma.user_sessions.findFirst.mockResolvedValue({ id: 's-1' });
      prisma.user_sessions.update.mockResolvedValue({ id: 's-1' });
      await service.touchSession('u-1', 's-1');
      expect(prisma.user_sessions.findFirst).toHaveBeenCalledWith({
        where: { id: 's-1', user_id: 'u-1' },
        select: { id: true },
      });
    });

    it('touchSession throws NotFound for a foreign session', async () => {
      prisma.user_sessions.findFirst.mockResolvedValue(null);
      await expect(service.touchSession('u-1', 's-1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('login attempts', () => {
    it('logs an attempt with the caller tenant', async () => {
      withTenant();
      prisma.profiles.findFirst.mockResolvedValue({ id: 'who' });
      prisma.login_attempts.create.mockResolvedValue({ id: 'l-1' });
      await service.logLoginAttempt('u-1', {
        email: 'a@b.c',
        success: false,
        user_id: 'who',
        failure_reason: 'bad password',
      });
      expect(prisma.login_attempts.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          email: 'a@b.c',
          success: false,
          tenant_id: 't-1',
          users: { connect: { id: 'who' } },
        }),
      });
    });

    it('rejects a supplied user_id outside the caller tenant', async () => {
      withTenant();
      prisma.profiles.findFirst.mockResolvedValue(null);

      await expect(
        service.logLoginAttempt('u-1', {
          email: 'victim@other.example',
          success: false,
          user_id: 'foreign-user',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(prisma.profiles.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-user', tenant_id: 't-1' },
        select: { id: true },
      });
      expect(prisma.login_attempts.create).not.toHaveBeenCalled();
    });

    it('rejects logging when the caller has no tenant context', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);

      await expect(
        service.logLoginAttempt('u-1', {
          email: 'a@b.c',
          success: false,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.login_attempts.create).not.toHaveBeenCalled();
    });

    it('clearLoginAttempts requires same-tenant target', async () => {
      withTenant();
      prisma.profiles.findFirst.mockResolvedValue(null);
      await expect(
        service.clearLoginAttempts('u-1', 'other'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('clearLoginAttempts deletes only the caller tenant history', async () => {
      withTenant();
      prisma.profiles.findFirst.mockResolvedValue({ id: 'shared-user' });
      prisma.login_attempts.deleteMany.mockResolvedValue({ count: 2 });

      await service.clearLoginAttempts('u-1', 'shared-user');

      expect(prisma.login_attempts.deleteMany).toHaveBeenCalledWith({
        where: { user_id: 'shared-user', tenant_id: 't-1' },
      });
    });
  });

  describe('audit + sensitive action', () => {
    it('resolveAuditEvent marks event resolved by caller', async () => {
      withTenant();
      prisma.security_audit_events.updateMany.mockResolvedValue({ count: 1 });
      prisma.security_audit_events.findFirst.mockResolvedValue({
        id: 'e-1',
        resolved: true,
        resolved_by: 'u-1',
      });
      const result = await service.resolveAuditEvent('u-1', 'e-1');
      expect(prisma.security_audit_events.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'e-1',
          tenant_id: 't-1',
          OR: [{ resolved: false }, { resolved: null }],
        },
        data: {
          resolved: true,
          resolved_at: expect.any(Date),
          resolved_by: 'u-1',
        },
      });
      expect(result.resolved_by).toBe('u-1');
    });

    it('resolveAuditEvent throws NotFound cross-tenant', async () => {
      withTenant();
      prisma.security_audit_events.findFirst.mockResolvedValue(null);
      await expect(
        service.resolveAuditEvent('u-1', 'e-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('logSensitiveAction writes a low-severity audit event [PENDING MIGRATION — NOT DEPLOYED: session_reauth_proofs]', async () => {
      withTenant();
      prisma.security_audit_events.create.mockResolvedValue({ id: 'e-2' });
      prisma.session_reauth_proofs.findFirst.mockResolvedValue({
        authenticated_at: new Date(),
        method: 'password',
      });
      await service.logSensitiveAction('u-1', 'session-sensitive', {
        action_type: 'modify',
        entity_type: 'invoice',
        entity_id: 'i-9',
      });
      expect(prisma.security_audit_events.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 't-1',
          user_id: 'u-1',
          event_type: 'sensitive_action_modify',
          severity: 'low',
          metadata: expect.objectContaining({
            reauth_method: 'password',
            reauth_completed: true,
          }),
        }),
      });
    });

    it('ignores forged re-auth fields and records false without session proof [PENDING MIGRATION — NOT DEPLOYED: session_reauth_proofs]', async () => {
      withTenant();
      prisma.session_reauth_proofs.findFirst.mockResolvedValue(null);
      await service.logSensitiveAction('u-1', 'session-without-proof', {
        action_type: 'view',
        entity_type: 'salary',
        entity_id: 'salary-tagged',
        reauth_method: 'forged' as never,
        reauth_completed: true,
      } as never);

      expect(prisma.security_audit_events.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          metadata: expect.objectContaining({
            entity_id: 'salary-tagged',
            reauth_method: null,
            reauth_completed: false,
          }),
        }),
      });
    });
  });
});
