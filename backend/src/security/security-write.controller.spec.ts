import { Test, TestingModule } from '@nestjs/testing';
import { SecurityWriteController } from './security-write.controller';
import { Security2faController } from './security-2fa.controller';
import { Security2faService } from './security-2fa.service';
import { SecurityWriteService } from './security-write.service';
import { SecurityService } from './security.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';

describe('SecurityWriteController', () => {
  let controller: SecurityWriteController;
  let twofa: Security2faController;
  const twofaDisable = jest.fn();

  const writes = {
    processGatePass: jest.fn(),
    updateSettings: jest.fn(),
    deleteSessions: jest.fn(),
    signOutAll: jest.fn(),
    touchSession: jest.fn(),
    clearLoginAttempts: jest.fn(),
    resolveAuditEvent: jest.fn(),
    logSensitiveAction: jest.fn(),
  };
  const security = {
    removeTrustedDevice: jest.fn(),
    disableMFA: jest.fn(),
  };

  const organizationScope = { tenantWide: true, organizationIds: [] } as const;
  const req = {
    user: { sub: 'u-1', tenant_id: 't-1', sessionId: 'session-controller' },
    organizationScope,
  } as never;

  beforeEach(async () => {
    twofaDisable.mockReset();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SecurityWriteController, Security2faController],
      providers: [
        { provide: SecurityWriteService, useValue: writes },
        {
          provide: PrismaService,
          useValue: { profiles: { findFirst: jest.fn() } },
        },
        { provide: SecurityService, useValue: security },
        {
          provide: Security2faService,
          useValue: {
            enable: jest.fn(),
            verify: jest.fn(),
            regenerateBackupCodes: jest.fn(),
            disable: twofaDisable,
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(SecurityWriteController);
    twofa = module.get(Security2faController);
  });

  afterEach(() => jest.clearAllMocks());

  it('processGatePass forwards caller sub, id and body', async () => {
    writes.processGatePass.mockResolvedValue({ id: 'p-1' });
    await controller.processGatePass(req, 'p-1', {
      status: 'approved',
      security_notes: 'ok',
    });
    expect(writes.processGatePass).toHaveBeenCalledWith(
      'u-1',
      'p-1',
      'approved',
      'ok',
      organizationScope,
    );
  });

  it('updateSettings forwards a spread patch', async () => {
    writes.updateSettings.mockResolvedValue({ success: true });
    await controller.updateSettings(req, { require_mfa: true });
    expect(writes.updateSettings).toHaveBeenCalledWith('u-1', {
      require_mfa: true,
    });
  });

  it('deleteSessions forwards session ids', async () => {
    await controller.deleteSessions(req, 'target', { sessionIds: ['s-1'] });
    expect(writes.deleteSessions).toHaveBeenCalledWith(
      'u-1',
      'target',
      ['s-1'],
      organizationScope,
    );
  });

  it('signOutAll delegates to signOutAll (revoke-all moved to PrincipalSessionRevokeController)', async () => {
    await controller.signOutAll(req, 'target');
    expect(writes.signOutAll).toHaveBeenCalledTimes(1);
    expect(writes.signOutAll).toHaveBeenCalledWith(
      'u-1',
      'target',
      organizationScope,
    );
  });

  it('touchSession uses caller sub as owner', async () => {
    await controller.touchSession(req, 's-1');
    expect(writes.touchSession).toHaveBeenCalledWith('u-1', 's-1');
  });

  it('removeTrustedDevice scopes to the caller', async () => {
    await controller.removeTrustedDevice(req, 'd-1');
    expect(security.removeTrustedDevice).toHaveBeenCalledWith('d-1', 'u-1');
  });

  it('does not expose a client-authoritative login-attempt writer', () => {
    expect(controller).not.toHaveProperty('logLoginAttempt');
  });

  it('clearLoginAttempts forwards the target user', async () => {
    await controller.clearLoginAttempts(req, 'target');
    expect(writes.clearLoginAttempts).toHaveBeenCalledWith(
      'u-1',
      'target',
      organizationScope,
    );
  });

  it('resolveAuditEvent forwards the event id and organization scope', async () => {
    await controller.resolveAuditEvent(req, 'e-1');
    expect(writes.resolveAuditEvent).toHaveBeenCalledWith(
      'u-1',
      'e-1',
      organizationScope,
    );
  });

  it('logSensitiveAction forwards the body', async () => {
    await controller.logSensitiveAction(req, {
      action_type: 'view',
      entity_type: 'student',
    });
    expect(writes.logSensitiveAction).toHaveBeenCalledWith(
      'u-1',
      'session-controller',
      { action_type: 'view', entity_type: 'student' },
    );
  });

  it('2fa disable operates on the caller and returns success', async () => {
    twofaDisable.mockResolvedValue({ success: true });
    const res = await twofa.disable(req);
    // Feature 42 FR-010: the factor change and assurance end go through
    // Security2faService.disable in one transaction.
    expect(twofaDisable).toHaveBeenCalledWith('u-1');
    expect(res).toEqual({ success: true });
  });
});
