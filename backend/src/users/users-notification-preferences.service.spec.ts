import { Test, TestingModule } from '@nestjs/testing';
import { UsersNotificationPreferencesService } from './users-notification-preferences.service';
import { PrismaService } from '../prisma/prisma.service';

describe('UsersNotificationPreferencesService', () => {
  let service: UsersNotificationPreferencesService;

  const mockPrisma = {
    notification_preferences: { upsert: jest.fn() },
    profiles: { findUnique: jest.fn(), update: jest.fn() },
    // F-040: callback-form $transaction runs the body with the tx client
    // (here the same mock), so the two writes commit atomically.
    $transaction: jest.fn((cb: (tx: typeof mockPrisma) => unknown) =>
      cb(mockPrisma),
    ),
  };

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

  it('maps the parent payload (*_notifications) onto channel columns', async () => {
    mockPrisma.notification_preferences.upsert.mockResolvedValue({ id: 'p1' });
    await service.upsert(
      'user-1',
      { email_notifications: false, sms_notifications: true },
      'tenant-1',
    );
    const arg = mockPrisma.notification_preferences.upsert.mock.calls[0][0];
    expect(arg.where).toEqual({ user_id: 'user-1' });
    expect(arg.update.email_enabled).toBe(false);
    expect(arg.update.sms_enabled).toBe(true);
  });

  it('maps the student payload (*_enabled) and persists consent flags', async () => {
    mockPrisma.notification_preferences.upsert.mockResolvedValue({ id: 'p1' });
    mockPrisma.profiles.findUnique.mockResolvedValue({
      consents: { existing: true },
    });
    mockPrisma.profiles.update.mockResolvedValue({});

    await service.upsert(
      'user-1',
      {
        email_enabled: true,
        photo_consent: true,
        data_sharing_consent: false,
        marketing_enabled: true,
      },
      'tenant-1',
    );

    const consentArg = mockPrisma.profiles.update.mock.calls[0][0];
    expect(consentArg.where).toEqual({ id: 'user-1' });
    expect(consentArg.data.consents).toMatchObject({
      existing: true,
      photo_consent: true,
      data_sharing_consent: false,
      marketing: true,
    });
  });

  it('does not touch profiles when no consent flags are present', async () => {
    mockPrisma.notification_preferences.upsert.mockResolvedValue({ id: 'p1' });
    await service.upsert('user-1', { email_enabled: true }, 'tenant-1');
    expect(mockPrisma.profiles.update).not.toHaveBeenCalled();
  });

  // F-040: prefs + consents are wrapped in one atomic $transaction.
  it('wraps the prefs+consents writes in a single $transaction', async () => {
    mockPrisma.notification_preferences.upsert.mockResolvedValue({ id: 'p1' });
    mockPrisma.profiles.findUnique.mockResolvedValue({ consents: {} });
    mockPrisma.profiles.update.mockResolvedValue({});
    await service.upsert('user-1', { photo_consent: true }, 'tenant-1');
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
  });
});
