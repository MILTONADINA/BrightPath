import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import * as admission from '../integrations/webhook-admission.guard';
import { WebhookProcessor } from './processors/webhook.processor';
import { WebhookSecretMigrationService } from './webhook-secret-migration.service';
import { verifyWebhookSignature } from '../common/graph-provider-webhook-delivery-policy-helper';

/**
 * Feature 76 / BP-BLUEPRINT-0462-001, migration step 2 (spec lines 218, 274,
 * 286, 329): stored plaintext webhook secrets move into encrypted
 * `webhook_signing_keys` rows and leave the settings JSON, in one transaction,
 * tenant-scoped, idempotently. The signing path then reads only the key row.
 *
 * The Prisma surface below is an in-memory store so the before/after state,
 * the rerun and every predicate are observable; a jest mock could not show
 * that a second run wrote nothing.
 */

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '99999999-9999-4999-8999-999999999999';
const ORG_A = '22222222-2222-4222-8222-222222222222';
const ORG_B = '88888888-8888-4888-8888-888888888888';
const SUB_A = '44444444-4444-4444-8444-444444444444';
const SUB_B = '77777777-7777-4777-8777-777777777777';
const URL_A = 'https://hooks.example.org/brightpath-a';
const URL_B = 'https://hooks.example.org/brightpath-b';
const PLAINTEXT_A = 'whsec-test-' + 'tenant-a-plaintext';
const PLAINTEXT_B = 'whsec-test-' + 'tenant-b-plaintext';

type Row = Record<string, unknown>;
type Where = Row;

interface WriteRecord {
  table: string;
  op: 'create' | 'updateMany' | 'deleteMany' | 'update';
  where?: Where;
  data?: Row;
}

function matches(row: Row, where: Where): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Where[]).some((c) => matches(row, c));
    if (key === 'AND') return (cond as Where[]).every((c) => matches(row, c));
    const value = row[key];
    if (
      cond !== null &&
      typeof cond === 'object' &&
      !Array.isArray(cond) &&
      !(cond instanceof Date)
    ) {
      const c = cond as Record<string, unknown>;
      if ('gt' in c)
        return (value as Date).getTime() > (c.gt as Date).getTime();
      if ('lte' in c)
        return (value as Date).getTime() <= (c.lte as Date).getTime();
      if ('not' in c) return value !== c.not;
      return true;
    }
    return value === cond;
  });
}

class FakeDb {
  private readonly tables = new Map<string, Row[]>();
  private counter = 0;
  readonly reads: Array<{ table: string; where: Where }> = [];
  readonly writes: WriteRecord[] = [];

  seed(table: string, rows: Row[]): Row[] {
    const copied = rows.map((row) => ({ ...row }));
    this.tables.set(table, copied);
    return copied;
  }

  rows(table: string): Row[] {
    return this.tables.get(table) ?? [];
  }

  private model(table: string) {
    const rows = () => {
      const existing = this.tables.get(table);
      if (existing) return existing;
      const created: Row[] = [];
      this.tables.set(table, created);
      return created;
    };
    return {
      findFirst: async (args: { where?: Where } = {}) => {
        const where = args.where ?? {};
        this.reads.push({ table, where });
        return rows().find((row) => matches(row, where)) ?? null;
      },
      findMany: async (args: { where?: Where } = {}) => {
        const where = args.where ?? {};
        this.reads.push({ table, where });
        return rows().filter((row) => matches(row, where));
      },
      create: async (args: { data: Row }) => {
        this.writes.push({ table, op: 'create', data: args.data });
        const row = { id: `${table}-${++this.counter}`, ...args.data };
        rows().push(row);
        return row;
      },
      updateMany: async (args: { where: Where; data: Row }) => {
        this.writes.push({
          table,
          op: 'updateMany',
          where: args.where,
          data: args.data,
        });
        const hit = rows().filter((row) => matches(row, args.where));
        for (const row of hit) Object.assign(row, args.data);
        return { count: hit.length };
      },
      deleteMany: async (args: { where: Where }) => {
        this.writes.push({ table, op: 'deleteMany', where: args.where });
        const kept = rows().filter((row) => !matches(row, args.where));
        const removed = rows().length - kept.length;
        this.tables.set(table, kept);
        return { count: removed };
      },
    };
  }

  client(): unknown {
    const client: Record<string, unknown> = {};
    for (const table of [
      'organizations',
      'tenant_admin_settings',
      'webhook_subscriptions',
      'webhook_signing_keys',
      'webhook_outbox',
      'webhook_deliveries',
    ]) {
      client[table] = this.model(table);
    }
    client.$transaction = async (fn: (tx: unknown) => unknown) => fn(client);
    return client;
  }
}

function encryptionDouble() {
  return {
    encrypt: jest.fn((value: string) => `enc(${value})`),
    decrypt: jest.fn((value: string) => value.replace(/^enc\((.*)\)$/, '$1')),
  };
}

function serviceFor(db: FakeDb) {
  const encryption = encryptionDouble();
  const service = new WebhookSecretMigrationService(
    db.client() as never,
    encryption as never,
  );
  return { service, encryption };
}

function settingsEntry(overrides: Row = {}): Row {
  return {
    id: 'wh-1',
    name: 'School receiver',
    url: URL_A,
    events: ['attendance.marked'],
    ...overrides,
  };
}

describe('feature 76 migration step 2 plaintext webhook secret relocation', () => {
  it('FR-011 BP-BLUEPRINT-0462-001 NOT_PROVEN (the contract trigger rejecting a settings secret is not yet executed against a real PostgreSQL) migration before/after: the stored secret becomes one encrypted CURRENT key with no plaintext left behind', async () => {
    const db = new FakeDb();
    db.seed('tenant_admin_settings', [
      {
        id: 'set-a',
        tenant_id: TENANT_A,
        key: 'webhooks',
        value: [settingsEntry({ secret: PLAINTEXT_A })],
      },
    ]);
    db.seed('webhook_subscriptions', [
      { id: SUB_A, tenant_id: TENANT_A, organization_id: ORG_A, url: URL_A },
    ]);
    const { service, encryption } = serviceFor(db);

    const before = db.rows('tenant_admin_settings')[0].value as Row[];
    expect(before[0].secret).toBe(PLAINTEXT_A);
    expect(db.rows('webhook_signing_keys')).toHaveLength(0);

    const report = await service.relocateTenant(TENANT_A);

    expect(report).toMatchObject({
      tenant_id: TENANT_A,
      settings_found: true,
      entries_with_secret: 1,
      keys_created: 1,
      subscriptions_created: 0,
      keys_already_present: 0,
      entries_unresolved: 0,
    });
    const after = db.rows('tenant_admin_settings')[0].value as Row[];
    expect(after).toHaveLength(1);
    expect(after[0]).not.toHaveProperty('secret');
    expect(after[0]).toMatchObject({ id: 'wh-1', url: URL_A });

    const keys = db.rows('webhook_signing_keys');
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatchObject({
      tenant_id: TENANT_A,
      organization_id: ORG_A,
      subscription_id: SUB_A,
      state: 'CURRENT',
    });
    expect(keys[0].secret_encrypted).not.toBe(PLAINTEXT_A);
    expect(encryption.encrypt).toHaveBeenCalledWith(PLAINTEXT_A);
    expect(encryption.decrypt(keys[0].secret_encrypted as string)).toBe(
      PLAINTEXT_A,
    );
    expect(db.rows('webhook_subscriptions')[0].current_key_id).toBe(keys[0].id);

    // Idempotent rerun: no plaintext remains, so nothing is created or written.
    const writesBefore = db.writes.length;
    const cleanedSnapshot = JSON.stringify(after);
    const rerun = await service.relocateTenant(TENANT_A);
    expect(rerun).toMatchObject({
      settings_found: true,
      entries_with_secret: 0,
      keys_created: 0,
      keys_already_present: 0,
    });
    expect(db.writes).toHaveLength(writesBefore);
    expect(db.rows('webhook_signing_keys')).toHaveLength(1);
    expect(JSON.stringify(db.rows('tenant_admin_settings')[0].value)).toBe(
      cleanedSnapshot,
    );
  });

  it('FR-011 BP-BLUEPRINT-0462-001 NOT_PROVEN (the contract trigger rejecting a settings secret is not yet executed against a real PostgreSQL) migration tenant isolation: relocating tenant A never reads or writes tenant B', async () => {
    const db = new FakeDb();
    db.seed('tenant_admin_settings', [
      {
        id: 'set-a',
        tenant_id: TENANT_A,
        key: 'webhooks',
        value: [settingsEntry({ secret: PLAINTEXT_A })],
      },
      {
        id: 'set-b',
        tenant_id: TENANT_B,
        key: 'webhooks',
        value: [settingsEntry({ url: URL_B, secret: PLAINTEXT_B })],
      },
    ]);
    db.seed('webhook_subscriptions', [
      { id: SUB_A, tenant_id: TENANT_A, organization_id: ORG_A, url: URL_A },
      { id: SUB_B, tenant_id: TENANT_B, organization_id: ORG_B, url: URL_B },
    ]);
    const { service } = serviceFor(db);

    await service.relocateTenant(TENANT_A);

    const tenantBRead = db.reads.filter(
      (read) => read.where?.tenant_id === TENANT_B,
    );
    expect(tenantBRead).toEqual([]);
    const settingsA = db
      .rows('tenant_admin_settings')
      .find((row) => row.tenant_id === TENANT_A);
    const settingsB = db
      .rows('tenant_admin_settings')
      .find((row) => row.tenant_id === TENANT_B);
    expect((settingsA?.value as Row[])[0]).not.toHaveProperty('secret');
    expect((settingsB?.value as Row[])[0].secret).toBe(PLAINTEXT_B);
    expect(db.rows('webhook_signing_keys')).toHaveLength(1);
    expect(db.rows('webhook_signing_keys')[0]).toMatchObject({
      tenant_id: TENANT_A,
      subscription_id: SUB_A,
    });
    for (const write of db.writes) {
      const scope = write.where ?? write.data;
      expect(scope?.tenant_id).toBe(TENANT_A);
    }
  });

  it.each([
    ['another tenant', ORG_B, 0, 1],
    ['this tenant', ORG_A, 1, 0],
  ])(
    'FR-011 BP-BLUEPRINT-0462-001 NOT_PROVEN (the contract trigger rejecting a settings secret is not yet executed against a real PostgreSQL) migration organization scope: an entry naming an organization of %s creates %i subscription(s)',
    async (_label, organizationId, created, unresolved) => {
      const db = new FakeDb();
      db.seed('organizations', [
        { id: ORG_A, tenant_id: TENANT_A },
        { id: ORG_B, tenant_id: TENANT_B },
      ]);
      db.seed('tenant_admin_settings', [
        {
          id: 'set-a',
          tenant_id: TENANT_A,
          key: 'webhooks',
          value: [
            settingsEntry({
              organization_id: organizationId,
              secret: PLAINTEXT_A,
            }),
          ],
        },
      ]);
      const { service } = serviceFor(db);

      const report = await service.relocateTenant(TENANT_A);

      expect(report).toMatchObject({
        subscriptions_created: created,
        keys_created: created,
        entries_unresolved: unresolved,
      });
      expect(db.rows('webhook_subscriptions')).toHaveLength(created);
      for (const row of db.rows('webhook_subscriptions')) {
        expect(row).toMatchObject({
          tenant_id: TENANT_A,
          organization_id: ORG_A,
        });
      }
      const stored = db.rows('tenant_admin_settings')[0].value as Row[];
      // An unresolved entry keeps its secret for an operator to reconcile.
      expect('secret' in stored[0]).toBe(unresolved === 1);
    },
  );

  it('FR-011 BP-BLUEPRINT-0462-001 NOT_PROVEN (the contract trigger rejecting a settings secret is not yet executed against a real PostgreSQL) migration contract: the SQL migration rejects plaintext secret keys and moves no data itself', () => {
    const migrationsDir = resolve(__dirname, '../../../supabase/migrations');
    const files = readdirSync(migrationsDir).filter((name) =>
      /^\d{14}_76_webhook_secret_contract\.sql$/.test(name),
    );
    expect(files).toHaveLength(1);
    const name = files[0];
    const sql = readFileSync(join(migrationsDir, name), 'utf8');

    // It is the latest migration, so it can never be replayed before the
    // tables and settings rows it constrains exist.
    const ownTimestamp = Number(name.slice(0, 14));
    for (const other of readdirSync(migrationsDir)) {
      const prefix = other.slice(0, 14);
      if (!/^\d{14}$/.test(prefix) || other === name) continue;
      expect(Number(prefix)).toBeLessThanOrEqual(ownTimestamp);
    }

    // Contract only: a trigger that refuses any settings write carrying a
    // `secret` key, on the three JSON settings stores.
    expect(sql).toContain('enforce_webhook_settings_no_plaintext_secret');
    expect(sql).toContain('RAISE EXCEPTION');
    expect(sql).toContain('brightpath_json_has_key');
    for (const trigger of [
      'tenant_admin_settings_no_plaintext_webhook_secret',
      'system_settings_no_plaintext_webhook_secret',
      'tenant_settings_no_plaintext_webhook_secret',
    ]) {
      expect(sql).toContain(`CREATE TRIGGER ${trigger}`);
    }

    // It decrypts nothing and moves nothing: no data statement at all.
    expect(sql).not.toMatch(/\bINSERT\s+INTO\b/i);
    expect(sql).not.toMatch(/\bDELETE\s+FROM\b/i);
    expect(sql).not.toMatch(/^\s*UPDATE\s+public\./im);
    expect(sql).not.toMatch(/\bpgp_sym_decrypt\b/i);
  });

  it('FR-011 BP-BLUEPRINT-0462-001 NOT_PROVEN (the contract trigger rejecting a settings secret is not yet executed against a real PostgreSQL) migration signing path: delivery signs with the decrypted key row and ignores a leftover settings secret', async () => {
    const db = new FakeDb();
    const keySecret = 'whsec-test-' + 'key-row';
    const leftover = 'whsec-test-' + 'leftover-settings';
    db.seed('tenant_admin_settings', [
      {
        id: 'set-a',
        tenant_id: TENANT_A,
        key: 'webhooks',
        value: [settingsEntry({ secret: leftover })],
      },
    ]);
    db.seed('webhook_subscriptions', [
      {
        id: SUB_A,
        tenant_id: TENANT_A,
        organization_id: ORG_A,
        url: URL_A,
        status: 'ACTIVE',
        verified_at: new Date('2026-11-01T00:00:00Z'),
        current_key_id: 'key-1',
      },
    ]);
    db.seed('webhook_signing_keys', [
      {
        id: 'key-1',
        tenant_id: TENANT_A,
        organization_id: ORG_A,
        subscription_id: SUB_A,
        secret_encrypted: `enc(${keySecret})`,
        state: 'CURRENT',
        created_at: new Date('2026-11-01T00:00:00Z'),
      },
    ]);
    db.seed('webhook_outbox', [
      {
        id: 'evt-1',
        tenant_id: TENANT_A,
        organization_id: ORG_A,
        event_type: 'attendance.marked',
        schema_version: '1',
        occurred_at: new Date(0),
        payload: {},
      },
    ]);
    db.seed('webhook_deliveries', [
      {
        id: 'del-1',
        tenant_id: TENANT_A,
        organization_id: ORG_A,
        outbox_id: 'evt-1',
        subscription_id: SUB_A,
        lease_owner: 'w1',
      },
    ]);
    const encryption = encryptionDouble();
    const post = jest.fn(
      async (_request: { headers: Record<string, string>; body: string }) => ({
        kind: 'response',
        status: 200,
      }),
    );
    const resolver = jest.fn(async () => [
      { address: '93.184.216.34', family: 4 },
    ]);
    const processor = new WebhookProcessor(
      db.client() as never,
      encryption as never,
      resolver as never,
      post as never,
    );
    const admitted = jest
      .spyOn(admission, 'isWebhookFeatureAdmitted')
      .mockReturnValue(true);

    try {
      await processor.attempt(
        {
          id: 'del-1',
          tenant_id: TENANT_A,
          organization_id: ORG_A,
          outbox_id: 'evt-1',
          subscription_id: SUB_A,
          attempt: 1,
        },
        'w1',
      );
    } finally {
      admitted.mockRestore();
    }

    const [request] = post.mock.calls[0];
    const timestamp = Number(request.headers['webhook-timestamp']);
    expect(
      verifyWebhookSignature(
        keySecret,
        request.headers,
        request.body,
        timestamp,
      ),
    ).toBe(true);
    expect(
      verifyWebhookSignature(
        leftover,
        request.headers,
        request.body,
        timestamp,
      ),
    ).toBe(false);
    expect(encryption.decrypt).toHaveBeenCalledWith(`enc(${keySecret})`);

    // The leftover settings secret is neither read for signing nor rewritten.
    expect(
      db.writes.some((write) => write.table === 'tenant_admin_settings'),
    ).toBe(false);
    expect((db.rows('tenant_admin_settings')[0].value as Row[])[0].secret).toBe(
      leftover,
    );
  });
});
