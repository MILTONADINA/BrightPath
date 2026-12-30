import {
  resolveStaffCtx,
  resolveSubjectCtx,
} from './alumni-consent-context.helper';
import { discloseAlumniRows } from './alumni-disclosure.helper';
import { putFieldVisibility } from './alumni-field-visibility.helper';

/**
 * In-memory Prisma double for the BPB-ALUMNI-PROFILE-CONSENT behaviour specs.
 * Supports exactly the query shapes the consent helpers use: equality, `in`,
 * null, `orderBy` (object or array), `distinct`, `take`, `select`, create,
 * createMany, updateMany, findFirst, findMany, count and `$transaction`.
 * Test-only: imported by *.spec.ts files.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function matches(row: Row, where: Where | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    const value = row[key];
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as { in?: unknown[] };
      if (Array.isArray(c.in)) return c.in.includes(value);
      return false;
    }
    if (cond instanceof Date && value instanceof Date) {
      return cond.getTime() === value.getTime();
    }
    if (cond === null) return value === null || value === undefined;
    return value === cond;
  });
}

function sortRows(rows: Row[], orderBy: unknown): Row[] {
  const keys = (
    Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : []
  ).flatMap((o) => Object.entries(o as Record<string, 'asc' | 'desc'>));
  return [...rows].sort((a, b) => {
    for (const [key, dir] of keys) {
      const av = a[key] as number | string;
      const bv = b[key] as number | string;
      if (av === bv) continue;
      const cmp = av > bv ? 1 : -1;
      return dir === 'desc' ? -cmp : cmp;
    }
    return 0;
  });
}

function pick(row: Row, select?: Record<string, boolean>): Row {
  if (!select) return { ...row };
  return Object.fromEntries(
    Object.keys(select).map((k) => [k, row[k] ?? null]),
  );
}

let seq = 0;

export class FakeTable {
  rows: Row[] = [];
  constructor(private readonly defaults: () => Row = () => ({})) {}

  findFirst(
    args: {
      where?: Where;
      orderBy?: unknown;
      select?: Record<string, boolean>;
    } = {},
  ) {
    const found = sortRows(
      this.rows.filter((r) => matches(r, args.where)),
      args.orderBy,
    )[0];
    return Promise.resolve(found ? pick(found, args.select) : null);
  }

  findMany(
    args: {
      where?: Where;
      orderBy?: unknown;
      select?: Record<string, boolean>;
      distinct?: string[];
      take?: number;
    } = {},
  ) {
    let rows = sortRows(
      this.rows.filter((r) => matches(r, args.where)),
      args.orderBy,
    );
    if (args.distinct) {
      const seen = new Set<string>();
      rows = rows.filter((r) => {
        const key = args.distinct!.map((k) => String(r[k])).join('|');
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }
    if (args.take !== undefined) rows = rows.slice(0, args.take);
    return Promise.resolve(rows.map((r) => pick(r, args.select)));
  }

  count(args: { where?: Where } = {}) {
    return Promise.resolve(
      this.rows.filter((r) => matches(r, args.where)).length,
    );
  }

  create(args: { data: Row; select?: Record<string, boolean> }) {
    const row = {
      id: `id-${++seq}`,
      ...this.defaults(),
      ...args.data,
    };
    this.rows.push(row);
    return Promise.resolve(pick(row, args.select));
  }

  async createMany(args: { data: Row[] }) {
    for (const data of args.data) await this.create({ data });
    return { count: args.data.length };
  }

  updateMany(args: { where?: Where; data: Row }) {
    const hits = this.rows.filter((r) => matches(r, args.where));
    for (const r of hits) Object.assign(r, args.data);
    return Promise.resolve({ count: hits.length });
  }
}

export const CONSENT_TABLES = [
  'alumni',
  'students',
  'alumni_purpose_grants',
  'alumni_field_visibility_grants',
  'alumni_directory_states',
  'alumni_contact_points',
  'alumni_external_profiles',
  'alumni_free_text',
  'alumni_award_links',
  'alumni_grant_withdrawal_events',
  'alumni_contributions',
] as const;

export type FakePrisma = Record<(typeof CONSENT_TABLES)[number], FakeTable> & {
  $transaction: <T>(fn: (tx: FakePrisma) => Promise<T>) => Promise<T>;
  $executeRaw: (...args: unknown[]) => Promise<number>;
};

export function makeFakePrisma(): FakePrisma {
  const receipt = () => ({ receipt_id: `rc-${++seq}`, revoked_at: null });
  const db = {} as FakePrisma;
  for (const name of CONSENT_TABLES) {
    (db as unknown as Record<string, FakeTable>)[name] = new FakeTable(
      name.endsWith('_grants') ? receipt : () => ({}),
    );
  }
  db.$transaction = (fn) => fn(db);
  db.$executeRaw = () => Promise.resolve(0);
  return db;
}

export const TENANT = '00000000-0000-4000-8000-000000000001';
export const SCHOOL = '00000000-0000-4000-8000-0000000000a1';
export const OTHER_SCHOOL = '00000000-0000-4000-8000-0000000000b2';
export const ALUMNUS = '00000000-0000-4000-8000-0000000000c1';
export const STUDENT = '00000000-0000-4000-8000-0000000000d1';
export const USER = '00000000-0000-4000-8000-0000000000e1';

/** Seeds one adult alumnus and returns deps wired to the fake. */
export function seedAlumnus(db: FakePrisma, now: Date) {
  db.students.rows.push({
    id: STUDENT,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    deleted_at: null,
  });
  db.alumni.rows.push({
    id: ALUMNUS,
    tenant_id: TENANT,
    student_id: STUDENT,
    organization_id: SCHOOL,
    identity_version: 1,
    status: 'active',
    full_name: 'Ama Mensah',
    current_city: 'Kumasi',
    current_country: 'GH',
    current_email: 'legacy@example.com',
    current_phone: '+233200000000',
    is_contactable: true,
    linkedin_url: 'https://linkedin.com/in/legacy',
    degree_obtained: 'Legacy copy',
    graduation_year: 2024,
  });
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    prisma: db as never,
    audit: audit as never,
    auditMock: audit,
    ports: {
      resolveSubject: jest
        .fn()
        .mockResolvedValue({ alumniId: ALUMNUS, adult: true }),
      awardFacts: jest.fn().mockResolvedValue(null),
    },
    now: () => now,
  };
}

/** A one-year window around the fixed test instant used by the row specs. */
export const ROW_NOW = new Date('2026-11-10T12:00:00Z');
export const ROW_WINDOW = {
  window_start: new Date('2026-11-01T00:00:00Z'),
  window_end: new Date('2027-11-01T00:00:00Z'),
};

/**
 * Row-spec world: one seeded adult alumnus, a subject context, a tenant-wide
 * staff context, and a STAFF/DIRECTORY disclosure read of the alumnus row
 * with one employment record.
 */
export async function buildConsentWorld(now: Date = ROW_NOW) {
  process.env.ENCRYPTION_KEY ??= 'test-key-test-key-test-key-test-key-0123';
  const db = makeFakePrisma();
  const deps = {
    ...seedAlumnus(db, now),
    encryption: { encrypt: (v: string) => `enc:${v.length}` } as never,
  };
  const subject = await resolveSubjectCtx(deps, TENANT, USER);
  const staff = await resolveStaffCtx(deps, TENANT, ALUMNUS, USER, {
    tenantWide: true,
    organizationIds: [],
  });
  const row = {
    ...db.alumni.rows[0],
    alumni_employment: [
      {
        company_name: 'Acme',
        job_title: 'Dev',
        industry: 'Tech',
        is_current: true,
      },
    ],
  };
  const read = async (
    audience: 'STAFF' | 'SAME_SCHOOL_ALUMNI' = 'STAFF',
    at: Date = now,
  ) =>
    (
      await discloseAlumniRows(
        db as never,
        TENANT,
        [SCHOOL],
        [row as never],
        audience,
        'DIRECTORY',
        at,
      )
    )[0] as Record<string, unknown>;
  const grantField = (
    field: string,
    audience: 'STAFF' | 'SAME_SCHOOL_ALUMNI' = 'STAFF',
  ) =>
    putFieldVisibility(deps, subject, field as never, {
      ...ROW_WINDOW,
      purpose: 'DIRECTORY',
      audience,
      expected_version: 0,
      intent_id: `f-${field}-${audience}`,
    });
  return { db, deps, subject, staff, read, grantField };
}
