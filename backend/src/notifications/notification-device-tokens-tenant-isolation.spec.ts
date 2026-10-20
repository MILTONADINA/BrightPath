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

  it('binds tenant_id to every registration UPDATE predicate', async () => {
    await service.registerDeviceToken('user-a', 'token-a', 'android');

    // INV-CONC-037: the void advisory lock is effect-only, so it is the first
    // $executeRaw call; the registration UPDATE follows it.
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
    expect(prisma.$executeRaw.mock.calls[0][0].strings.join('')).toContain(
      'pg_advisory_xact_lock',
    );
    for (const [statement] of prisma.$executeRaw.mock.calls.slice(1)) {
      expect(statement.strings.join('')).toContain('WHERE tenant_id =');
      expect(statement.values).toContain(tenantId);
    }
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(prisma.$queryRaw.mock.calls[0][0].strings.join('')).toContain(
      "settings->'tokens' @>",
    );
  });

  it('evicts a shared physical token from an owner in another tenant', async () => {
    const foreignTenant = '22222222-2222-4222-8222-222222222222';
    let foreignTokens = ['shared-token'];
    prisma.$queryRaw.mockImplementation(async () => {
      return foreignTokens.includes('shared-token')
        ? [
            {
              id: '33333333-3333-4333-8333-333333333333',
              tenant_id: foreignTenant,
              setting_category: 'device_tokens_foreign-user',
            },
          ]
        : [];
    });
    prisma.$executeRaw.mockImplementation(async (statement: any) => {
      const sql = statement.strings.join('');
      if (
        sql.includes('WHERE id =') &&
        statement.values.includes(foreignTenant)
      ) {
        foreignTokens = foreignTokens.filter(
          (token) => token !== 'shared-token',
        );
      }
      return 1;
    });

    await service.registerDeviceToken('user-a', 'shared-token', 'android');

    expect(foreignTokens).toEqual([]);
    const foreignUpdate = prisma.$executeRaw.mock.calls.find(
      ([statement]: any[]) =>
        statement.strings.join('').includes('WHERE id =') &&
        statement.values.includes(foreignTenant),
    );
    expect(foreignUpdate).toBeDefined();
    expect(foreignUpdate?.[0].values).toContain(foreignTenant);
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
