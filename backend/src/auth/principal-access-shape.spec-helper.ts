import { randomUUID } from 'node:crypto';
import {
  MemoryGrantStore,
  deliveryPrisma,
  grant,
} from './principal-capabilities.spec-helper';
import { exitPrisma } from './principal-capabilities.issue.spec-helper';
import { type GrantRecord, type NewGrant } from './principal-grant.store';

/**
 * Test support for the access response-shape specs (INV-CONTRACT-023). The
 * shared in-memory grant store returns `GrantRecord`, but production returns
 * the whole `access_grants` row, which also carries `updated_at` and `role`.
 * These doubles add those columns (as the database defaults them) so a shape
 * proof judges what production sends.
 */

type Row = Record<string, unknown>;

/** A grant row with every `access_grants` column. */
export function grantRow(overrides: Partial<GrantRecord> = {}): GrantRecord {
  const base = grant(overrides);
  return { updated_at: base.created_at, role: null, ...base } as GrantRecord;
}

/** MemoryGrantStore whose created rows carry the database-defaulted columns. */
export class PrismaShapedGrantStore extends MemoryGrantStore {
  override async createGrant(input: NewGrant) {
    const row = await super.createGrant(input);
    Object.assign(row, { updated_at: row.created_at, role: null });
    return row;
  }
}

function memoryTable(rows: Row[], defaults: () => Row) {
  const match = (row: Row, where: Row = {}) =>
    Object.entries(where).every(([key, value]) => row[key] === value);
  return {
    findFirst: jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(rows.find((r) => match(r, where)) ?? null),
    ),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = { ...defaults(), ...data };
      rows.push(row);
      return Promise.resolve(row);
    }),
    createMany: jest.fn(({ data }: { data: Row[] }) => {
      data.forEach((d) => rows.push({ ...defaults(), ...d }));
      return Promise.resolve({ count: data.length });
    }),
    updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
      const hits = rows.filter((r) => match(r, where));
      hits.forEach((r) => Object.assign(r, data));
      return Promise.resolve({ count: hits.length });
    }),
  };
}

/**
 * Prisma double for PrincipalAccessAdminService and PrincipalCapabilitiesService:
 * the shared exit-fence and delivery doubles plus `access_custom_roles` and
 * `access_exit_fences` tables with their database-defaulted columns.
 */
export function accessPrisma(store: MemoryGrantStore) {
  const prisma = exitPrisma(store);
  const deliveries = deliveryPrisma();
  const at = () => new Date();
  const items = prisma.items;
  const workItems = memoryTable(items, () => ({
    id: randomUUID(),
    detail: null,
    created_at: at(),
    updated_at: at(),
  }));
  return Object.assign(prisma, {
    access_grant_deliveries: deliveries.access_grant_deliveries,
    access_custom_roles: memoryTable([], () => ({
      id: randomUUID(),
      forbidden_purposes: [],
      created_at: at(),
    })),
    access_exit_fences: memoryTable([], () => ({
      id: randomUUID(),
      created_at: at(),
      updated_at: at(),
    })),
    access_exit_work_items: {
      ...prisma.access_exit_work_items,
      createMany: workItems.createMany,
    },
  });
}
