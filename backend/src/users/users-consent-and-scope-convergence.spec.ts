import { PrismaService } from '../prisma/prisma.service';
import { UsersProfileService } from './users-profile.service';
import { UsersNotificationPreferencesService } from './users-notification-preferences.service';
import { UsersRolesAdminService } from './users-roles-admin.service';

/*
 * Regression specs for four users-module findings (adjudication batch users-a):
 *   - INV-TENANCY-002: a school-scoped admin's role listing excludes tenant-wide rows.
 *   - INV-CONC-001 + INV-DATA-006: concurrent consent writes both survive, and a
 *     later consent write cannot replace a recorded terms acceptance date.
 * The fakes model Postgres-side JSON merge for `$executeRaw` (the atomic
 * UPDATE in users-consent-merge.helper.ts) and keep the Prisma `update` replace
 * semantics, so a reverted read-modify-write fails here.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown> | undefined;
type RawSql = { values: unknown[] };

const IMMUTABLE_KEYS = [
  'terms_accepted_at',
  'privacy_accepted_at',
  'data_processing_accepted_at',
];

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function matches(row: Row, where: Where): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    if (key === 'AND')
      return (value as Row[]).every((w) => matches(row, w as Row));
    if (key === 'OR')
      return (value as Row[]).some((w) => matches(row, w as Row));
    const cell = row[key] ?? null;
    if (value === null) return cell === null;
    if (typeof value === 'object') {
      const op = value as Record<string, unknown>;
      if ('in' in op) return (op.in as unknown[]).includes(cell);
      if ('not' in op) return op.not === null ? cell !== null : cell !== op.not;
      throw new Error(`unmodelled where operator in ${key}`);
    }
    return cell === value;
  });
}

/** Model of the atomic consent merge: values = [patchJson, userId, tenantId|null]. */
function applyConsentMerge(row: Row, sql: RawSql): number {
  const [patchJson, id, tenant] = sql.values as [string, string, string | null];
  if (row.id !== id) return 0;
  if (tenant !== null && row.tenant_id !== tenant) return 0;
  const base =
    row.consents &&
    typeof row.consents === 'object' &&
    !Array.isArray(row.consents)
      ? (row.consents as Row)
      : {};
  const kept = Object.fromEntries(
    Object.entries(base).filter(([key]) => IMMUTABLE_KEYS.includes(key)),
  );
  row.consents = { ...base, ...(JSON.parse(patchJson) as Row), ...kept };
  return 1;
}

describe('role listing scope (INV-TENANCY-002)', () => {
  it('a school-A admin reading a school-B user sees no tenant-wide role rows', async () => {
    const rows: Row[] = [
      {
        id: 'r1',
        user_id: 'actor',
        tenant_id: 't1',
        organization_id: 'school-a',
        role: 'admin',
      },
      {
        id: 'r2',
        user_id: 'target',
        tenant_id: 't1',
        organization_id: 'school-b',
        role: 'teacher',
      },
      {
        id: 'r3',
        user_id: 'target',
        tenant_id: 't1',
        organization_id: null,
        role: 'principal',
      },
    ];
    const prisma = {
      user_roles: {
        findMany: jest.fn(async ({ where }: { where: Where }) =>
          rows.filter((r) => matches(r, where)).map(clone),
        ),
      },
    };
    const service = new UsersRolesAdminService(
      prisma as unknown as PrismaService,
    );

    const result = await service.listRoles('target', 't1', 'actor');

    expect(result.some((row) => row.organization_id === null)).toBe(false);
  });
});

describe('consent JSON writes are serialized by the database (INV-CONC-001)', () => {
  it('two concurrent profile consent writes both survive', async () => {
    const row: Row = { id: 'u1', consents: {} };
    const prisma = {
      profiles: {
        findUnique: jest.fn(async () => clone(row)),
        update: jest.fn(async ({ data }: { data: Row }) => {
          row.consents = data.consents;
          return clone(row);
        }),
      },
      $executeRaw: jest.fn(async (sql: RawSql) => applyConsentMerge(row, sql)),
    };
    const service = new UsersProfileService(prisma as unknown as PrismaService);

    await Promise.all([
      service.updateProfileConsents('u1', { marketing: true }),
      service.updateProfileConsents('u1', { photo_consent: true }),
    ]);

    expect(row.consents).toMatchObject({
      marketing: true,
      photo_consent: true,
    });
  });

  it('two concurrent notification-preference saves keep both consent flags', async () => {
    const profile: Row = { id: 'u1', tenant_id: 't1', consents: {} };
    const pref: Row = {
      id: 'p1',
      user_id: 'u1',
      tenant_id: 't1',
      email_enabled: true,
      sms_enabled: false,
      whatsapp_enabled: false,
    };
    const client = {
      notification_preferences: {
        findFirst: jest.fn(async ({ where }: { where: Where }) =>
          matches(pref, where) ? clone(pref) : null,
        ),
        update: jest.fn(async () => clone(pref)),
      },
      profiles: {
        findUnique: jest.fn(async ({ where }: { where: Where }) =>
          matches(profile, where) ? clone(profile) : null,
        ),
        update: jest.fn(
          async ({ where, data }: { where: Where; data: Row }) => {
            if (!matches(profile, where)) throw new Error('P2025');
            profile.consents = data.consents;
            return clone(profile);
          },
        ),
      },
      $executeRaw: jest.fn(async (sql: RawSql) =>
        applyConsentMerge(profile, sql),
      ),
      $transaction: jest.fn((cb: (tx: unknown) => unknown): Promise<unknown> =>
        Promise.resolve(cb(client)),
      ),
    };
    const service = new UsersNotificationPreferencesService(
      client as unknown as PrismaService,
    );

    await Promise.all([
      service.upsert('u1', { marketing_emails: true } as never, 't1'),
      service.upsert('u1', { photo_consent: true } as never, 't1'),
    ]);

    expect(profile.consents).toMatchObject({
      marketing: true,
      photo_consent: true,
    });
  });
});

describe('legal acceptance timestamps (INV-DATA-006)', () => {
  it('a later consent write cannot replace a recorded terms acceptance date', async () => {
    const row: Row = {
      id: 'u1',
      consents: { terms_accepted_at: '2026-01-10T09:00:00.000Z' },
    };
    const prisma = {
      profiles: {
        findUnique: jest.fn(async () => clone(row)),
        update: jest.fn(async ({ data }: { data: Row }) => {
          row.consents = data.consents;
          return clone(row);
        }),
      },
      $executeRaw: jest.fn(async (sql: RawSql) => applyConsentMerge(row, sql)),
    };
    const service = new UsersProfileService(prisma as unknown as PrismaService);

    await service.updateProfileConsents('u1', {
      terms_accepted_at: '2019-01-01T00:00:00.000Z',
    });

    expect((row.consents as Record<string, unknown>).terms_accepted_at).toBe(
      '2026-01-10T09:00:00.000Z',
    );
  });
});
