import { Test, TestingModule } from '@nestjs/testing';
import { Security2faController } from './security-2fa.controller';
import { SecurityService } from './security.service';
import { Security2faService } from './security-2fa.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('Security2faController', () => {
  let controller: Security2faController;
  const security = { disableMFA: jest.fn().mockResolvedValue(undefined) };
  const twoFactor = {
    status: jest.fn().mockResolvedValue({ id: '2fa1', enabled: true }),
    enable: jest.fn().mockResolvedValue({ enabled: true }),
    verify: jest.fn().mockResolvedValue({ valid: true }),
    regenerateBackupCodes: jest.fn().mockResolvedValue({ codes: ['a'] }),
    disable: jest.fn().mockResolvedValue({ success: true }),
  };
  const req = {
    user: { sub: 'user-1', sessionId: 'session-1' },
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [Security2faController],
      providers: [
        { provide: SecurityService, useValue: security },
        { provide: Security2faService, useValue: twoFactor },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(Security2faController);
  });

  afterEach(() => jest.clearAllMocks());

  it('status delegates with the caller sub', async () => {
    const r = await controller.status(req);
    expect(r).toEqual({ id: '2fa1', enabled: true });
    expect(twoFactor.status).toHaveBeenCalledWith('user-1');
  });

  it('enable delegates with the caller sub', async () => {
    const r = await controller.enable(req);
    expect(r).toEqual({ enabled: true });
    expect(twoFactor.enable).toHaveBeenCalledWith('user-1');
  });

  it('verify delegates with caller + code', async () => {
    const r = await controller.verify(req, { code: '123456' });
    expect(r).toEqual({ valid: true });
    expect(twoFactor.verify).toHaveBeenCalledWith('user-1', '123456', req.user);
  });

  it('regenerateBackupCodes delegates with the caller sub', async () => {
    const r = await controller.regenerateBackupCodes(req);
    expect(r).toEqual({ codes: ['a'] });
    expect(twoFactor.regenerateBackupCodes).toHaveBeenCalledWith('user-1');
  });

  // Feature 42 FR-010: disable runs through Security2faService.disable, which
  // ends the session's assurance in the same transaction as the factor change.
  it('disable delegates with the caller sub and returns success', async () => {
    const r = await controller.disable(req);
    expect(r).toEqual({ success: true });
    expect(twoFactor.disable).toHaveBeenCalledWith('user-1');
    expect(security.disableMFA).not.toHaveBeenCalled();
  });
});
