import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { SecurityMfaMethodsController } from './security-mfa-methods.controller';
import { SecurityService } from './security.service';
import { SecurityMfaMethodsService } from './security-mfa-methods.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('SecurityMfaMethodsController', () => {
  let controller: SecurityMfaMethodsController;

  const security = {
    verifyMfaMethodById: jest.fn(),
  };

  // Removal moved to SecurityMfaMethodsService.removeById (factor removal
  // ends the session's assurance in the same transaction).
  const methods = {
    removeById: jest.fn(),
  };

  const req = { user: { sub: 'u-1', tenant_id: 't-1' } } as never;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SecurityMfaMethodsController],
      providers: [
        { provide: SecurityService, useValue: security },
        { provide: SecurityMfaMethodsService, useValue: methods },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(SecurityMfaMethodsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('verifyMethod forwards caller sub and mfa id', async () => {
    security.verifyMfaMethodById.mockResolvedValue({ success: true });
    await controller.verifyMethod(req, 'mfa-1');
    expect(security.verifyMfaMethodById).toHaveBeenCalledWith('u-1', 'mfa-1');
  });

  it('removeMethod forwards caller sub and mfa id', async () => {
    methods.removeById.mockResolvedValue({ success: true });
    await controller.removeMethod(req, 'mfa-1');
    expect(methods.removeById).toHaveBeenCalledWith('u-1', 'mfa-1');
  });

  it('verifyMethod refuses with a 401 when JWT carries no sub', async () => {
    security.verifyMfaMethodById.mockResolvedValue({ success: true });
    await expect(
      Promise.resolve().then(() =>
        controller.verifyMethod({ user: {} } as never, 'mfa-1'),
      ),
    ).rejects.toThrow(UnauthorizedException);
    expect(security.verifyMfaMethodById).not.toHaveBeenCalled();
  });

  it('removeMethod refuses with a 401 when req.user is undefined', async () => {
    methods.removeById.mockResolvedValue({ success: true });
    await expect(
      Promise.resolve().then(() =>
        controller.removeMethod({} as never, 'mfa-1'),
      ),
    ).rejects.toThrow(UnauthorizedException);
    expect(methods.removeById).not.toHaveBeenCalled();
  });
});
