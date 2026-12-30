import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { UsersNotificationPreferencesService } from './users-notification-preferences.service';
import { PrismaService } from '../prisma/prisma.service';

describe('UsersNotificationPreferencesService', () => {
  let service: UsersNotificationPreferencesService;
  // Stored profiles.consents for the atomic merge model below.
  let storedConsents: Record<string, unknown> = {};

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
    // Atomic consent merge (users-consent-merge.helper.ts, INV-CONC-001):
    // values = [patchJson, userId, tenantId|null]. Acceptance keys are kept.
    $executeRaw: jest.fn(async (sql: { values: unknown[] }) => {
      const [patchJson] = sql.values as [string];
      const kept = Object.fromEntries(
        Object.entries(storedConsents).filter(([k]) =>
          [
            'terms_accepted_at',
            'privacy_accepted_at',
            'data_processing_accepted_at',
          ].includes(k),
        ),
      );
      storedConsents = {
        ...storedConsents,
        ...(JSON.parse(patchJson) as Record<string, unknown>),
        ...kept,
      };
      return 1;
    }),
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

    expect(mockPrisma.notification_preferences.findFirst).toHaveBeenCalledWith({
      where: { user_id: 'user-1', tenant_id: 'tenant-1' },
    });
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
    storedConsents = { existing: true };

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

    const merge = mockPrisma.$executeRaw.mock.calls[0][0] as {
      values: unknown[];
    };
    expect(merge.values.slice(1)).toEqual(['user-1', 'tenant-1', 'tenant-1']);
    expect(storedConsents).toMatchObject({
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
    expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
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

  it('scopes a no-tenant upsert to tenant-less rows and keeps all channel columns explicit', async () => {
    mockPrisma.notification_preferences.findFirst.mockResolvedValue(null);
    mockPrisma.notification_preferences.create.mockResolvedValue({
      id: 'legacy-prefs',
    });

    await service.upsert('user-legacy', {
      email_enabled: false,
      sms_enabled: true,
      whatsapp_enabled: true,
    });

    expect(mockPrisma.notification_preferences.upsert).not.toHaveBeenCalled();
    expect(mockPrisma.notification_preferences.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: 'user-legacy',
        OR: [{ tenant_id: null }, { tenant_id: null }],
      },
    });
    expect(mockPrisma.notification_preferences.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        user_id: 'user-legacy',
        tenant_id: null,
        email_enabled: false,
        sms_enabled: true,
        whatsapp_enabled: true,
      }),
    });
  });

  it('updates a tenant-less row for a tenant-less session with the null-tenant predicate', async () => {
    mockPrisma.notification_preferences.findFirst.mockResolvedValue({
      id: 'legacy-prefs',
      tenant_id: null,
    });
    mockPrisma.notification_preferences.update.mockResolvedValue({
      id: 'legacy-prefs',
    });

    await service.upsert('user-legacy', { whatsapp_enabled: true });

    expect(mockPrisma.notification_preferences.update).toHaveBeenCalledWith({
      where: { id: 'legacy-prefs', user_id: 'user-legacy', tenant_id: null },
      data: expect.objectContaining({ whatsapp_enabled: true }),
    });
    expect(
      mockPrisma.notification_preferences.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('CROSS-TENANT: a tenant-less session never writes a tenant-bound row', async () => {
    // The tenant-bound row is invisible to the scoped lookup, so the create
    // hits the user_id unique index and is refused without touching it.
    mockPrisma.notification_preferences.findFirst.mockResolvedValue(null);
    mockPrisma.notification_preferences.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(
      service.upsert('user-1', { email_enabled: false }),
    ).rejects.toThrow('Notification preferences are out of scope');
    expect(mockPrisma.notification_preferences.upsert).not.toHaveBeenCalled();
    expect(mockPrisma.notification_preferences.update).not.toHaveBeenCalled();
  });

  it('CROSS-TENANT: a tenant-less session reads only tenant-less preferences', async () => {
    mockPrisma.notification_preferences.findFirst.mockResolvedValue(null);
    mockPrisma.profiles.findFirst.mockResolvedValue(null);

    await service.getForUser('user-1');

    expect(mockPrisma.notification_preferences.findFirst).toHaveBeenCalledWith({
      where: { user_id: 'user-1', tenant_id: null },
    });
    expect(mockPrisma.profiles.findFirst).toHaveBeenCalledWith({
      where: { id: 'user-1', tenant_id: null },
      select: { consents: true },
    });
    expect(
      mockPrisma.notification_preferences.findUnique,
    ).not.toHaveBeenCalled();
    expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('updates preferences already owned by the requested tenant', async () => {
    mockPrisma.notification_preferences.findFirst.mockResolvedValue({
      id: 'owned-prefs',
      tenant_id: 'tenant-1',
    });
    mockPrisma.notification_preferences.update.mockResolvedValue({
      id: 'owned-prefs',
    });

    await service.upsert('user-1', { sms_enabled: true }, 'tenant-1');

    expect(mockPrisma.notification_preferences.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'owned-prefs', user_id: 'user-1', tenant_id: 'tenant-1' },
      }),
    );
  });

  it('claims a legacy NULL-tenant row before updating it', async () => {
    mockPrisma.notification_preferences.findFirst.mockResolvedValue({
      id: 'legacy-prefs',
      tenant_id: null,
    });
    mockPrisma.notification_preferences.updateMany.mockResolvedValue({
      count: 1,
    });
    mockPrisma.notification_preferences.update.mockResolvedValue({
      id: 'legacy-prefs',
    });

    await service.upsert('user-1', { email_enabled: false }, 'tenant-1');

    expect(mockPrisma.notification_preferences.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'legacy-prefs', user_id: 'user-1', tenant_id: null },
      }),
    );
    expect(mockPrisma.notification_preferences.update).toHaveBeenCalled();
  });

  it('fails closed if claiming a legacy row loses its compare-and-swap', async () => {
    mockPrisma.notification_preferences.findFirst.mockResolvedValue({
      id: 'legacy-prefs',
      tenant_id: null,
    });
    mockPrisma.notification_preferences.updateMany.mockResolvedValue({
      count: 0,
    });

    await expect(
      service.upsert('user-1', { email_enabled: false }, 'tenant-1'),
    ).rejects.toThrow('could not be tenant-bound');
    expect(mockPrisma.notification_preferences.update).not.toHaveBeenCalled();
  });

  it('maps a tenant-unique create race to an out-of-scope error', async () => {
    mockPrisma.notification_preferences.findFirst.mockResolvedValue(null);
    mockPrisma.notification_preferences.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicate', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(
      service.upsert('user-1', { email_enabled: false }, 'tenant-1'),
    ).rejects.toThrow('Notification preferences are out of scope');
  });
});
