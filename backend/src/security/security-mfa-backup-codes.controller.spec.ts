import { Test, TestingModule } from '@nestjs/testing';
import { SecurityMfaBackupCodesController } from './security-mfa-backup-codes.controller';
import { SecurityMfaBackupCodesService } from './security-mfa-backup-codes.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SameTenantUserGuard } from './same-tenant-user.guard';

describe('SecurityMfaBackupCodesController', () => {
  let controller: SecurityMfaBackupCodesController;
  const backupCodes = {
    status: jest.fn().mockResolvedValue({ total: 10, used: 2 }),
    consume: jest.fn().mockResolvedValue(true),
  };
  // No prisma provided -> assertMfaSelfOrAdmin short-circuits (early return),
  // so these tests exercise pure delegation.
  const req = { user: { sub: 'user-1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SecurityMfaBackupCodesController],
      providers: [
        { provide: SecurityMfaBackupCodesService, useValue: backupCodes },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SameTenantUserGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(SecurityMfaBackupCodesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('status delegates with the path userId', async () => {
    const r = await controller.status('user-1', req);
    expect(r).toEqual({ total: 10, used: 2 });
    expect(backupCodes.status).toHaveBeenCalledWith('user-1');
  });

  it('validate consumes the code and returns { valid }', async () => {
    const r = await controller.validate('user-1', { code: 'abcd1234' }, req);
    expect(r).toEqual({ valid: true });
    expect(backupCodes.consume).toHaveBeenCalledWith('user-1', 'abcd1234');
  });

  it('validate returns { valid: false } when no code matched', async () => {
    backupCodes.consume.mockResolvedValueOnce(false);
    const r = await controller.validate('user-1', { code: 'nope' }, req);
    expect(r).toEqual({ valid: false });
  });
});
