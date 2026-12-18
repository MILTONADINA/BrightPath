import { saveIntegrationSettings } from './settings-integration-store.helper';

type StoredRow = {
  id: string;
  provider: string;
  is_active: boolean;
  config_encrypted: string;
  created_at: Date | null;
  updated_at: Date | null;
};

function concurrentHarness(initial: StoredRow | null) {
  let stored = initial;
  let lockTail = Promise.resolve();
  let creates = 0;
  let updates = 0;
  const updateWheres: unknown[] = [];

  const prisma = {
    $transaction: jest.fn(async (callback: (tx: any) => Promise<unknown>) => {
      const priorLock = lockTail;
      let releaseLock!: () => void;
      lockTail = new Promise<void>((resolve) => {
        releaseLock = resolve;
      });
      let lockAcquired = false;
      const tx = {
        $executeRaw: jest.fn(async () => {
          await priorLock;
          lockAcquired = true;
          return 1;
        }),
        integration_settings: {
          findFirst: jest.fn(async () => {
            const snapshot = stored ? { ...stored } : null;
            await Promise.resolve();
            return snapshot;
          }),
          create: jest.fn(async ({ data }: any) => {
            creates += 1;
            stored = {
              id: `created-row-${creates}`,
              ...data,
              created_at: null,
              updated_at: null,
            };
            return { ...stored };
          }),
          update: jest.fn(async ({ where, data }: any) => {
            updates += 1;
            updateWheres.push(where);
            stored = { ...stored!, ...data, id: where.id };
            return { ...stored };
          }),
        },
      };
      try {
        return await callback(tx);
      } finally {
        // A mutation that omits the lock must not deadlock this test harness.
        if (!lockAcquired) await priorLock;
        releaseLock();
      }
    }),
  };
  return {
    prisma,
    stored: () => stored,
    creates: () => creates,
    updates: () => updates,
    updateWheres: () => updateWheres,
  };
}

const encryption = {
  encrypt: (plaintext: string) => `ENC(${plaintext})`,
  decrypt: (ciphertext: string) => ciphertext.slice(4, -1),
};

function decoded(row: StoredRow | null) {
  expect(row).not.toBeNull();
  return JSON.parse(encryption.decrypt(row!.config_encrypted));
}

describe('saveIntegrationSettings concurrency', () => {
  it('serializes decrypt-merge-encrypt so concurrent partial edits both survive', async () => {
    const harness = concurrentHarness({
      id: 'existing-email-row-tag',
      provider: 'smtp',
      is_active: true,
      config_encrypted:
        'ENC({"smtp_host":"old","from_name":"old","smtp_password":"keep-tag"})',
      created_at: null,
      updated_at: null,
    });

    await Promise.all([
      saveIntegrationSettings(
        harness.prisma as any,
        encryption as any,
        'tenant-concurrent-tag',
        'email',
        'smtp',
        true,
        { smtp_host: 'host-edit-tag' },
      ),
      saveIntegrationSettings(
        harness.prisma as any,
        encryption as any,
        'tenant-concurrent-tag',
        'email',
        'smtp',
        true,
        { from_name: 'name-edit-tag' },
      ),
    ]);

    expect(decoded(harness.stored())).toEqual({
      smtp_host: 'host-edit-tag',
      from_name: 'name-edit-tag',
      smtp_password: 'keep-tag',
    });
    expect(harness.updates()).toBe(2);
    // Each write is tenant-predicated, not keyed by the row id alone.
    expect(harness.updateWheres()).toEqual([
      { id: 'existing-email-row-tag', tenant_id: 'tenant-concurrent-tag' },
      { id: 'existing-email-row-tag', tenant_id: 'tenant-concurrent-tag' },
    ]);
  });

  it('serializes first setup to one authoritative row while allowing provider change', async () => {
    const harness = concurrentHarness(null);

    await Promise.all([
      saveIntegrationSettings(
        harness.prisma as any,
        encryption as any,
        'tenant-first-setup-tag',
        'email',
        'smtp',
        true,
        { smtp_host: 'smtp-host-tag' },
      ),
      saveIntegrationSettings(
        harness.prisma as any,
        encryption as any,
        'tenant-first-setup-tag',
        'email',
        'ses',
        true,
        { from_name: 'ses-name-tag' },
      ),
    ]);

    expect(harness.creates()).toBe(1);
    expect(harness.updates()).toBe(1);
    expect(harness.stored()).toMatchObject({
      id: 'created-row-1',
      provider: 'ses',
    });
    expect(decoded(harness.stored())).toEqual({
      smtp_host: 'smtp-host-tag',
      from_name: 'ses-name-tag',
    });
  });
});
