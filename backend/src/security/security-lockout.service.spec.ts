import { Test, TestingModule } from '@nestjs/testing';
import { SecurityLockoutService } from './security-lockout.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SecurityLockoutService.adminUnlockAccount (F-040)', () => {
  let service: SecurityLockoutService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn(), update: jest.fn() },
    security_audit_events: { create: jest.fn() },
    login_attempts: { create: jest.fn(), count: jest.fn() },
    // F-040: array-form $transaction resolves each PrismaPromise in the batch.
    $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecurityLockoutService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(SecurityLockoutService);
    jest.clearAllMocks();
  });

  it('unlocks and audits inside one atomic $transaction', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    mockPrisma.profiles.update.mockResolvedValue({});
    mockPrisma.security_audit_events.create.mockResolvedValue({});

    const res = await service.adminUnlockAccount('user-1', 'admin-1');

    expect(res).toEqual({ success: true });
    // Both writes batched into a single transaction.
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(mockPrisma.$transaction.mock.calls[0][0]).toHaveLength(2);
    expect(mockPrisma.profiles.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'user-1' },
        data: expect.objectContaining({ status: 'active' }),
      }),
    );
    expect(mockPrisma.security_audit_events.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 't1',
          user_id: 'user-1',
          event_type: 'account_unlocked',
        }),
      }),
    );
  });

  it('falls back to the zero-uuid tenant when the profile is missing', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(null);
    mockPrisma.profiles.update.mockResolvedValue({});
    mockPrisma.security_audit_events.create.mockResolvedValue({});

    await service.adminUnlockAccount('user-1', 'admin-1');

    expect(mockPrisma.security_audit_events.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: '00000000-0000-0000-0000-000000000000',
        }),
      }),
    );
  });
});

describe('SecurityLockoutService.recordLoginAttempt (tenant attribution)', () => {
  let service: SecurityLockoutService;

  const prisma = {
    profiles: { findUnique: jest.fn() },
    login_attempts: { create: jest.fn().mockResolvedValue({}) },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecurityLockoutService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(SecurityLockoutService);
    jest.clearAllMocks();
    prisma.login_attempts.create.mockResolvedValue({});
  });

  // Rows were written with tenant_id = NULL while BOTH readers in
  // security-login-attempts.service.ts filter on an exact tenant_id match, so
  // the security console showed an empty login history for every user forever
  // and the failed-login counter sat at 0 — while the rows existed in the table.
  it('stamps the caller tenant on the row so the security console can read it', async () => {
    await service.recordLoginAttempt('user-1', '10.0.0.1', true, 'tenant-1');

    expect(prisma.login_attempts.create).toHaveBeenCalledWith({
      data: {
        user_id: 'user-1',
        ip_address: '10.0.0.1',
        success: true,
        tenant_id: 'tenant-1',
      },
    });
    // The caller supplied it, so no extra profile lookup is needed.
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('falls back to the profile tenant when the caller supplies none', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-2' });

    await service.recordLoginAttempt('user-1', '10.0.0.1', false);

    expect(prisma.login_attempts.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-2',
          success: false,
        }),
      }),
    );
  });

  it('still writes the row when no tenant can be resolved at all', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);

    await service.recordLoginAttempt('user-1', '10.0.0.1', true);

    expect(prisma.login_attempts.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tenant_id: null }),
      }),
    );
  });
});
