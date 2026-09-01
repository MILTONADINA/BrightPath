import { Test, TestingModule } from '@nestjs/testing';
import { UsersNotificationPreferencesService } from './users-notification-preferences.service';
import { PrismaService } from '../prisma/prisma.service';

describe('UsersNotificationPreferencesService', () => {
  let service: UsersNotificationPreferencesService;

  const mockPrisma = {
    notification_preferences: {
      upsert: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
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

  it('getForUser merges channel toggles with profiles.consents flags', async () => {
    mockPrisma.notification_preferences.findFirst.mockResolvedValue({
      tenant_id: 'tenant-1',
      email_enabled: true,
      sms_enabled: false,
      whatsapp_enabled: true,
    });
    mockPrisma.profiles.findFirst.mockResolvedValue({
      consents: { marketing: true, photo_consent: false },
    });

    const result = await service.getForUser('user-1', 'tenant-1');

    expect(mockPrisma.notification_preferences.findFirst).toHaveBeenCalledWith(
      {
        where: { user_id: 'user-1', tenant_id: 'tenant-1' },
      },
    );
    expect(result).toEqual({
      user_id: 'user-1',
      tenant_id: 'tenant-1',
      email_enabled: true,
      sms_enabled: false,
      whatsapp_enabled: true,
      marketing_enabled: true,
      photo_consent: false,
      data_sharing_consent: false,
    });
  });

  it('getForUser returns safe defaults when no prefs row exists', async () => {
    mockPrisma.notification_preferences.findFirst.mockResolvedValue(null);
    mockPrisma.profiles.findFirst.mockResolvedValue(null);

    const result = await service.getForUser('user-1', 'tenant-1');

    expect(result).toEqual({
      user_id: 'user-1',
      tenant_id: null,
      email_enabled: true,
      sms_enabled: false,
      whatsapp_enabled: false,
      marketing_enabled: false,
      photo_consent: false,
      data_sharing_consent: false,
    });
  });

  it('maps the parent payload (*_notifications) onto channel columns', async () => {
    mockPrisma.notification_preferences.findFirst.mockResolvedValue(null);
    mockPrisma.notification_preferences.create.mockResolvedValue({ id: 'p1' });
    await service.upsert(
      'user-1',
      { email_notifications: false, sms_notifications: true },
      'tenant-1',
    );
    const arg = mockPrisma.notification_preferences.create.mock.calls[0][0];
    expect(arg.data.email_enabled).toBe(false);
    expect(arg.data.sms_enabled).toBe(true);
  });

  it('maps the student payload (*_enabled) and persists consent flags', async () => {
    mockPrisma.notification_preferences.findFirst.mockResolvedValue(null);
    mockPrisma.notification_preferences.create.mockResolvedValue({ id: 'p1' });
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
    expect(consentArg.where).toEqual({ id: 'user-1', tenant_id: 'tenant-1' });
    expect(consentArg.data.consents).toMatchObject({
      existing: true,
      photo_consent: true,
      data_sharing_consent: false,
      marketing: true,
    });
  });

  it('does not touch profiles when no consent flags are present', async () => {
    mockPrisma.notification_preferences.findFirst.mockResolvedValue(null);
    mockPrisma.notification_preferences.create.mockResolvedValue({ id: 'p1' });
    await service.upsert('user-1', { email_enabled: true }, 'tenant-1');
    expect(mockPrisma.profiles.update).not.toHaveBeenCalled();
  });

  // F-040: prefs + consents are wrapped in one atomic $transaction.
  it('wraps the prefs+consents writes in a single $transaction', async () => {
    mockPrisma.notification_preferences.findFirst.mockResolvedValue(null);
    mockPrisma.notification_preferences.create.mockResolvedValue({ id: 'p1' });
    mockPrisma.profiles.findUnique.mockResolvedValue({ consents: {} });
    mockPrisma.profiles.update.mockResolvedValue({});
    await service.upsert('user-1', { photo_consent: true }, 'tenant-1');
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
  });
});
