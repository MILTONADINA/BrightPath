import { NotificationDeviceTokensService } from './notification-device-tokens.service';

describe('NotificationDeviceTokensService tenant isolation (INV-TENANCY-001)', () => {
  const tenantId = '11111111-1111-4111-8111-111111111111';
  let prisma: Record<string, any>;
  let service: NotificationDeviceTokensService;

  beforeEach(() => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: tenantId }),
      },
      tenant_settings: {
        findFirst: jest.fn().mockResolvedValue({ settings: { tokens: ['x'] } }),
        create: jest.fn(),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn(async (work: (tx: unknown) => unknown) =>
        work(prisma),
      ),
    };
    service = new NotificationDeviceTokensService(prisma as never);
  });

  it('binds tenant_id to eviction and registration UPDATE predicates', async () => {
    await service.registerDeviceToken('user-a', 'token-a', 'android');

    expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
    for (const [statement] of prisma.$executeRaw.mock.calls) {
      expect(statement.strings.join('')).toContain('WHERE tenant_id =');
      expect(statement.values).toContain(tenantId);
    }
  });

  it('reads only the row belonging to the user current tenant', async () => {
    prisma.tenant_settings.findFirst.mockResolvedValue({
      settings: { tokens: [{ token: 'tenant-token' }] },
    });

    await expect(service.getDeviceTokens('user-a')).resolves.toEqual([
      'tenant-token',
    ]);
    expect(prisma.tenant_settings.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: tenantId,
        setting_category: 'device_tokens_user-a',
      },
    });
  });

  it('binds tenant_id to unregister and fails closed after tenant removal', async () => {
    await service.unregisterDeviceToken('user-a', 'token-a');
    const statement = prisma.$executeRaw.mock.calls[0][0];
    expect(statement.strings.join('')).toContain('WHERE tenant_id =');
    expect(statement.values).toContain(tenantId);

    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(service.getDeviceTokens('user-a')).resolves.toEqual([]);
    await service.unregisterDeviceToken('user-a', 'token-a');
    expect(prisma.tenant_settings.findFirst).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });
});
