import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { UsersNotificationPreferencesService } from './users-notification-preferences.service';
import { PrismaService } from '../prisma/prisma.service';

// Ledger entries users-17 and users-18. Both reach the tenant-scoped create
// branch of upsert(). A unique-key conflict (P2002) on that create is mapped to
// a 403 'out of scope' refusal (documented in the service comment), not a 500,
// and the channel toggle update is never reached, so no partial write commits.
describe('UsersNotificationPreferencesService.upsert create conflict (ledger users-17, users-18)', () => {
  let service: UsersNotificationPreferencesService;
  const tx = {
    notification_preferences: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    $executeRaw: jest.fn(),
  };
  const mockPrisma = {
    $transaction: jest.fn((cb: (client: typeof tx) => unknown) => cb(tx)),
  };
  const uniqueConflict = () =>
    new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: 'test',
    });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersNotificationPreferencesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UsersNotificationPreferencesService);
  });

  afterEach(() => jest.clearAllMocks());

  it('users-17: a double-submitted first save loses the create race and is refused with 403, not a 500', async () => {
    tx.notification_preferences.findFirst.mockResolvedValue(null);
    tx.notification_preferences.create.mockRejectedValue(uniqueConflict());

    const save = service.upsert('user-1', { email_enabled: false }, 'tenant-1');

    await expect(save).rejects.toBeInstanceOf(ForbiddenException);
    await expect(save).rejects.toThrow(
      'Notification preferences are out of scope',
    );
    expect(tx.notification_preferences.update).not.toHaveBeenCalled();
    expect(tx.notification_preferences.updateMany).not.toHaveBeenCalled();
  });

  it('users-18: a foreign-tenant preference row yields a 403 refusal and no channel toggle is applied', async () => {
    tx.notification_preferences.findFirst.mockResolvedValue({
      id: 'pref-1',
      user_id: 'user-1',
      tenant_id: 'tenant-other',
    });
    tx.notification_preferences.create.mockRejectedValue(uniqueConflict());

    const save = service.upsert(
      'user-1',
      { sms_enabled: true, photo_consent: true },
      'tenant-1',
    );

    await expect(save).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.notification_preferences.update).not.toHaveBeenCalled();
    expect(tx.notification_preferences.updateMany).not.toHaveBeenCalled();
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });
});
