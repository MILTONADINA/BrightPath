import { createInMemoryPrisma, InMemoryTable } from './in-memory-store';
import type { AdversePersistenceFixture } from './two-tenant-fixture';

/** Per-table fault hooks; set `faults.<table>.create = () => { throw … }` to inject. */
export type TableFaults = { create?: () => void; updateMany?: () => void };

const TABLES = [
  'audit_facts',
  'audit_preattempts',
  'audit_logs',
  'job_queue',
  'tenants',
  'organizations',
  'business_records',
  'outbox',
  'idempotency_keys',
] as const;
export type DurableProcessTable = (typeof TABLES)[number];

const UNIQUES: Record<DurableProcessTable, string[][]> = {
  audit_facts: [['tenant_id', 'sequence'], ['audit_event_id']],
  audit_preattempts: [['effect_id']],
  audit_logs: [],
  job_queue: [['id']],
  tenants: [['id']],
  organizations: [['id']],
  business_records: [['id']],
  outbox: [],
  // Feature 15 data model: unique (tenant_id, caller, operation, key).
  idempotency_keys: [['tenant_id', 'caller', 'operation', 'key']],
};

/**
 * In-memory store for feature 15 behaviour specs, seeded with the fixture's
 * tenants and organizations (tenant B's group root and sibling schools).
 */
export function createDurableProcessStore(fx: AdversePersistenceFixture) {
  const faults = Object.fromEntries(
    TABLES.map((t) => [t, {} as TableFaults]),
  ) as Record<DurableProcessTable, TableFaults>;
  const tables = Object.fromEntries(
    TABLES.map((t) => [t, new InMemoryTable(UNIQUES[t], faults[t])]),
  ) as Record<DurableProcessTable, InMemoryTable>;
  tables.tenants.rows = fx.tenantRows.map((r) => ({ ...r }));
  tables.organizations.rows = fx.organizationRows.map((r) => ({ ...r }));
  const db = createInMemoryPrisma(tables);
  return { db, tables, faults };
}

export type DurableProcessStore = ReturnType<typeof createDurableProcessStore>;

/** Throw from one table operation until cleared. */
export function injectFault(
  store: DurableProcessStore,
  table: DurableProcessTable,
  op: keyof TableFaults,
  message = 'injected persistence failure',
): () => void {
  store.faults[table][op] = () => {
    throw new Error(message);
  };
  return () => {
    delete store.faults[table][op];
  };
}
