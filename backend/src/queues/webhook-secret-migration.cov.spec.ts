import { WebhookSecretMigrationService } from './webhook-secret-migration.service';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '99999999-9999-4999-8999-999999999999';
const ORG_A = '22222222-2222-4222-8222-222222222222';
const SUB_A = '44444444-4444-4444-8444-444444444444';
const URL_A = 'https://hooks.example.org/brightpath-a';
const PLAINTEXT = 'whsec-test-' + 'tenant-a-plaintext';
// Deliberately not a UUID: the stored JSON names a school that cannot be used.
const NOT_A_UUID = 'school-of-another-tenant';
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Row = Record<string, unknown>;

interface Entry extends Row {
  url?: unknown;
  events?: unknown;
  organization_id?: unknown;
  subscription_id?: unknown;
  secret?: string;
}

interface TxDouble {
  tenant_admin_settings: { findFirst: jest.Mock; updateMany: jest.Mock };
  webhook_subscriptions: {
    findFirst: jest.Mock;
    create: jest.Mock;
    updateMany: jest.Mock;
  };
  webhook_signing_keys: { findFirst: jest.Mock; create: jest.Mock };
  organizations: { findFirst: jest.Mock };
}

function txDouble(): TxDouble {
  return {
    tenant_admin_settings: {
      findFirst: jest.fn(async () => null),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    webhook_subscriptions: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(async (args: { data: Row }) => ({
        id: 'sub-created',
        organization_id: args.data.organization_id,
      })),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    webhook_signing_keys: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(async (args: { data: Row }) => ({
        id: 'key-created',
        ...args.data,
      })),
    },
    organizations: { findFirst: jest.fn(async () => ({ id: ORG_A })) },
  };
}

function serviceFor(tx: TxDouble) {
  const transaction = jest.fn(
    async (run: (inner: unknown) => Promise<unknown>) => run(tx),
  );
  const encryption = { encrypt: jest.fn((value: string) => `enc(${value})`) };
  const service = new WebhookSecretMigrationService(
    { $transaction: transaction } as never,
    encryption as never,
  );
  return { service, encryption, transaction };
}

/** One settings row whose JSON value holds the given entries. */
function withSettings(tx: TxDouble, value: unknown): void {
  tx.tenant_admin_settings.findFirst.mockResolvedValue({
    id: 'set-a',
    value,
  });
}

/** The stripped value written back by the single settings updateMany call. */
function writtenValue(tx: TxDouble): unknown[] {
  const [args] = tx.tenant_admin_settings.updateMany.mock.calls[0] as [
    { where: Row; data: { value: unknown[] } },
  ];
  return args.data.value;
}

describe('WebhookSecretMigrationService outcome paths', () => {
  it('reports an absent settings row as nothing to do and writes nothing', async () => {
    const tx = txDouble();
    const { service, transaction } = serviceFor(tx);

    const report = await service.relocateTenant(TENANT_A);

    expect(report).toEqual({
      tenant_id: TENANT_A,
      settings_found: false,
      entries_with_secret: 0,
      keys_created: 0,
      subscriptions_created: 0,
      keys_already_present: 0,
      entries_unresolved: 0,
    });
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
      timeout: 30_000,
    });
    expect(tx.tenant_admin_settings.updateMany).not.toHaveBeenCalled();
    expect(tx.webhook_signing_keys.create).not.toHaveBeenCalled();
  });

  it('reports a settings value that is not an array as found with no entries', async () => {
    const tx = txDouble();
    withSettings(tx, { url: URL_A });
    const { service } = serviceFor(tx);

    const report = await service.relocateTenant(TENANT_A);

    expect(report).toMatchObject({
      settings_found: true,
      entries_with_secret: 0,
      entries_unresolved: 0,
    });
    expect(tx.tenant_admin_settings.updateMany).not.toHaveBeenCalled();
  });

  it('counts an entry whose scanned secret no longer maps to an object as unresolved', async () => {
    const tx = txDouble();
    const entry: Entry = {
      url: URL_A,
      events: ['attendance.marked'],
      organization_id: ORG_A,
      secret: PLAINTEXT,
    };
    // The stored array is mutated between the plaintext scan and the read, so
    // the position that held the secret now holds a non-object.
    let reads = 0;
    const stored: unknown[] = [];
    Object.defineProperty(stored, 0, {
      enumerable: true,
      configurable: true,
      get: () => (++reads === 1 ? entry : 'replaced-by-another-writer'),
    });
    withSettings(tx, stored);
    const { service } = serviceFor(tx);

    const report = await service.relocateTenant(TENANT_A);

    expect(report).toMatchObject({
      settings_found: true,
      entries_with_secret: 1,
      entries_unresolved: 1,
      keys_created: 0,
    });
    expect(tx.webhook_subscriptions.findFirst).not.toHaveBeenCalled();
    expect(tx.webhook_signing_keys.create).not.toHaveBeenCalled();
    // Nothing was handled, so the settings row is never rewritten.
    expect(tx.tenant_admin_settings.updateMany).not.toHaveBeenCalled();
  });

  it.each([
    [
      'a non-https URL',
      { secret: PLAINTEXT, url: 'http://hooks.example.org/a', events: ['a'] },
    ],
    [
      'no usable organization id',
      {
        secret: PLAINTEXT,
        url: URL_A,
        organization_id: NOT_A_UUID,
        events: ['a'],
      },
    ],
    [
      'no usable events',
      { secret: PLAINTEXT, url: URL_A, organization_id: ORG_A, events: [] },
    ],
  ])(
    'leaves an entry with %s unresolved and keeps its plaintext secret',
    async (_label, entry: Entry) => {
      const tx = txDouble();
      withSettings(tx, [entry]);
      const { service } = serviceFor(tx);

      const report = await service.relocateTenant(TENANT_A);

      expect(report).toMatchObject({
        settings_found: true,
        entries_with_secret: 1,
        entries_unresolved: 1,
        keys_created: 0,
        subscriptions_created: 0,
      });
      expect(tx.webhook_signing_keys.create).not.toHaveBeenCalled();
      expect(tx.tenant_admin_settings.updateMany).not.toHaveBeenCalled();
    },
  );

  it('leaves an entry unresolved when its organization belongs to another tenant', async () => {
    const tx = txDouble();
    withSettings(tx, [
      { secret: PLAINTEXT, url: URL_A, organization_id: ORG_A, events: ['a'] },
    ]);
    tx.organizations.findFirst.mockResolvedValue(null);
    const { service } = serviceFor(tx);

    const report = await service.relocateTenant(TENANT_A);

    expect(report).toMatchObject({
      entries_with_secret: 1,
      entries_unresolved: 1,
      subscriptions_created: 0,
      keys_created: 0,
    });
    expect(tx.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: ORG_A, tenant_id: TENANT_A },
      select: { id: true },
    });
    expect(tx.webhook_subscriptions.create).not.toHaveBeenCalled();
    expect(tx.tenant_admin_settings.updateMany).not.toHaveBeenCalled();
  });

  it('counts an existing CURRENT key as already present and creates no second key', async () => {
    const tx = txDouble();
    withSettings(tx, [
      { secret: PLAINTEXT, url: URL_A, events: ['attendance.marked'] },
    ]);
    tx.webhook_subscriptions.findFirst.mockResolvedValue({
      id: SUB_A,
      organization_id: ORG_A,
    });
    tx.webhook_signing_keys.findFirst.mockResolvedValue({ id: 'key-existing' });
    const { service } = serviceFor(tx);

    const report = await service.relocateTenant(TENANT_A);

    expect(report).toMatchObject({
      entries_with_secret: 1,
      keys_created: 0,
      keys_already_present: 1,
      entries_unresolved: 0,
    });
    expect(tx.webhook_signing_keys.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT_A,
        organization_id: ORG_A,
        subscription_id: SUB_A,
        state: 'CURRENT',
      },
      select: { id: true },
    });
    expect(tx.webhook_signing_keys.create).not.toHaveBeenCalled();
    // The handled secret is still stripped from the settings JSON.
    expect(writtenValue(tx)[0]).not.toHaveProperty('secret');
  });
});

describe('WebhookSecretMigrationService subscription resolution', () => {
  it('resolves a named subscription id inside this tenant without a URL lookup', async () => {
    const tx = txDouble();
    withSettings(tx, [
      {
        secret: PLAINTEXT,
        url: URL_A,
        subscription_id: SUB_A,
        organization_id: ORG_A,
        events: ['attendance.marked'],
      },
    ]);
    tx.webhook_subscriptions.findFirst.mockResolvedValue({
      id: SUB_A,
      organization_id: ORG_A,
    });
    const { service } = serviceFor(tx);

    const report = await service.relocateTenant(TENANT_A);

    expect(report).toMatchObject({
      subscriptions_created: 0,
      keys_created: 1,
      entries_unresolved: 0,
    });
    expect(tx.webhook_subscriptions.findFirst).toHaveBeenCalledTimes(1);
    expect(tx.webhook_subscriptions.findFirst).toHaveBeenCalledWith({
      where: { id: SUB_A, tenant_id: TENANT_A },
      select: { id: true, organization_id: true },
    });
    expect(tx.webhook_subscriptions.create).not.toHaveBeenCalled();
    expect(tx.webhook_subscriptions.updateMany).toHaveBeenCalledWith({
      where: {
        id: SUB_A,
        tenant_id: TENANT_A,
        organization_id: ORG_A,
      },
      data: { current_key_id: 'key-created', updated_at: expect.any(Date) },
    });
  });

  it('falls back to the URL when the named subscription id is not in this tenant', async () => {
    const tx = txDouble();
    withSettings(tx, [
      { secret: PLAINTEXT, url: URL_A, subscription_id: SUB_A },
    ]);
    tx.webhook_subscriptions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'sub-by-url', organization_id: ORG_A });
    const { service } = serviceFor(tx);

    const report = await service.relocateTenant(TENANT_A);

    expect(report).toMatchObject({
      subscriptions_created: 0,
      keys_created: 1,
    });
    expect(tx.webhook_subscriptions.findFirst).toHaveBeenCalledTimes(2);
    expect(tx.webhook_subscriptions.findFirst).toHaveBeenNthCalledWith(2, {
      where: { tenant_id: TENANT_A, url: URL_A },
      select: { id: true, organization_id: true },
    });
    expect(tx.webhook_signing_keys.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ subscription_id: 'sub-by-url' }),
      }),
    );
  });

  it('creates a PENDING_VERIFICATION subscription under the tenant organization, then encrypts the secret', async () => {
    const tx = txDouble();
    withSettings(tx, [
      {
        secret: PLAINTEXT,
        url: URL_A,
        organization_id: ORG_A,
        events: ['attendance.marked', 'student.created'],
      },
    ]);
    const { service, encryption } = serviceFor(tx);

    const report = await service.relocateTenant(TENANT_A);

    expect(report).toMatchObject({
      settings_found: true,
      entries_with_secret: 1,
      subscriptions_created: 1,
      keys_created: 1,
      entries_unresolved: 0,
    });
    const [created] = tx.webhook_subscriptions.create.mock.calls[0] as [
      { data: Row },
    ];
    expect(created.data).toMatchObject({
      tenant_id: TENANT_A,
      organization_id: ORG_A,
      url: URL_A,
      events: ['attendance.marked', 'student.created'],
      status: 'PENDING_VERIFICATION',
    });
    expect(created.data.intent_id).toMatch(UUID_RE);
    expect(created.data.request_digest).toMatch(/^[0-9a-f]{64}$/);

    expect(encryption.encrypt).toHaveBeenCalledWith(PLAINTEXT);
    expect(tx.webhook_signing_keys.create).toHaveBeenCalledWith({
      data: {
        tenant_id: TENANT_A,
        organization_id: ORG_A,
        subscription_id: 'sub-created',
        secret_encrypted: `enc(${PLAINTEXT})`,
        state: 'CURRENT',
      },
      select: { id: true },
    });
    expect(tx.webhook_subscriptions.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'sub-created',
        tenant_id: TENANT_A,
        organization_id: ORG_A,
      },
      data: { current_key_id: 'key-created', updated_at: expect.any(Date) },
    });

    expect(tx.tenant_admin_settings.updateMany).toHaveBeenCalledTimes(1);
    const stored = writtenValue(tx);
    expect(stored).toHaveLength(1);
    expect(stored[0]).not.toHaveProperty('secret');
    expect(stored[0]).toMatchObject({ url: URL_A });
  });
});

describe('WebhookSecretMigrationService module graph', () => {
  type ServiceModule = typeof import('./webhook-secret-migration.service');

  /** Loads the service when its dependency module exports no class. */
  function loadWithoutEncryptionService(): ServiceModule {
    let mod!: ServiceModule;
    jest.isolateModules(() => {
      jest.doMock('../common/encryption.service', () => ({
        EncryptionService: undefined,
      }));
      mod = require('./webhook-secret-migration.service') as ServiceModule;
    });
    return mod;
  }

  afterEach(() => {
    jest.dontMock('../common/encryption.service');
  });

  it('still decorates and constructs when the dependency class is absent (metadata falls back to Object)', async () => {
    const mod = loadWithoutEncryptionService();
    expect(
      Reflect.getMetadata(
        'design:paramtypes',
        mod.WebhookSecretMigrationService,
      ),
    ).toEqual([Object, Object]);

    const tx = txDouble();
    const client = {
      $transaction: async (run: (inner: unknown) => Promise<unknown>) =>
        run(tx),
    };
    const instance = new mod.WebhookSecretMigrationService(
      client as never,
      { encrypt: (value: string) => value } as never,
    );
    expect(await instance.relocateTenant(TENANT_B)).toMatchObject({
      tenant_id: TENANT_B,
      settings_found: false,
    });
  });
});
