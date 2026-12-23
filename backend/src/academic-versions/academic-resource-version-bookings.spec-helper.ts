import { execFileSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import {
  ACTOR,
  OTHER_TENANT,
  SCHOOL,
  SIBLING_SCHOOL,
  TENANT,
  prismaDouble,
} from './academic-versions-fixture.spec-helper';

/**
 * FR-038 booking fixtures. Writes go to an in-memory double; the shipped
 * `$queryRaw` statement runs on a real PostgreSQL engine (PGlite) built from the
 * real timetable and resource-version migrations, in a READ ONLY transaction.
 */
const BACKEND = join(__dirname, '../..');
const MIGRATIONS = join(BACKEND, '../supabase/migrations');
const RUNNER = join(__dirname, 'academic-resource-version-pglite-runner.mjs');
export const LINK_MIGRATION = join(
  MIGRATIONS,
  '20261223070000_academic_resource_facility_link.sql',
);

const uuid = (kind: number, n: number) =>
  `${String(kind).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const KEY = uuid(1, 1);
export const ROOM = uuid(2, 1);
export const NEW_ROOM = uuid(2, 2);
export const SIBLING_ROOM = uuid(2, 3);
export const FOREIGN_ROOM = uuid(2, 4);
export const UNOWNED_ROOM = uuid(2, 5);
export const MISMATCH_ROOM = uuid(2, 6);
export const OTHER_SCHOOL_OF_OTHER_TENANT = uuid(3, 1);
export const CHANGED_AT = '2027-02-01T09:00:00.000Z';
export const ZONE = 'Africa/Nairobi';

const WEEK = [1, 2, 3, 4, 5].map((weekday) => ({
  weekday,
  starts_at: '07:00',
  ends_at: '18:00',
}));

export const DEFINITION = {
  name: 'Lab 1',
  resource_kind: 'laboratory',
  capacity: 30,
  effective_from: '2027-01-01',
  availability: WEEK,
  accessibility: [] as string[],
  safety_assertions: [] as Array<{ kind: string; expires_on?: string }>,
  evidence_provenance: 'Survey',
};

export const CHANGE = {
  ...DEFINITION,
  intent_id: uuid(4, 1),
  base_version_no: 1,
};

export type Row = Record<string, unknown>;

export const FACILITIES: Row[] = [
  { id: ROOM, tenant_id: TENANT, organization_id: SCHOOL },
  { id: NEW_ROOM, tenant_id: TENANT, organization_id: SCHOOL },
  { id: SIBLING_ROOM, tenant_id: TENANT, organization_id: SIBLING_SCHOOL },
  {
    id: FOREIGN_ROOM,
    tenant_id: OTHER_TENANT,
    organization_id: OTHER_SCHOOL_OF_OTHER_TENANT,
  },
  { id: UNOWNED_ROOM, tenant_id: TENANT, organization_id: null },
  // Another tenant's row carrying this school's id: only the tenant predicate refuses it.
  { id: MISMATCH_ROOM, tenant_id: OTHER_TENANT, organization_id: SCHOOL },
];

export function storedVersion(over: Row = {}): Row {
  return {
    ...DEFINITION,
    id: uuid(5, 1),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    resource_key: KEY,
    version_no: 1,
    facility_id: ROOM,
    effective_from: new Date(`${DEFINITION.effective_from}T00:00:00.000Z`),
    status: 'published',
    published_by: ACTOR,
    published_at: new Date('2027-01-01T09:00:00.000Z'),
    intent_id: uuid(4, 99),
    intent_digest: 'a'.repeat(64),
    ...over,
  };
}

/** One dated claim; `from`/`to` are school-local `YYYY-MM-DD HH:MM`. */
export interface Booking {
  n: number;
  from: string;
  to: string;
  tenant?: string;
  school?: string;
  facility?: string;
  kind?: 'room' | 'resource' | 'staff' | 'cohort';
  createdAt?: string;
  releasedAt?: string;
  withdrawal?: { recordedAt: string; effectiveAt: string };
}

export const bookingId = (n: number) => uuid(6, n);
export const versionId = (n: number) => uuid(7, n);

export const booking = (
  n: number,
  date = '2027-03-08',
  start = '08:00',
  end = '09:00',
  over: Partial<Booking> = {},
): Booking => ({
  n,
  from: `${date} ${start}`,
  to: `${date} ${end}`,
  ...over,
});

const text = (value: unknown) => `'${String(value).replace(/'/g, "''")}'`;
const local = (value: string) =>
  `(${text(value)}::timestamp AT TIME ZONE '${ZONE}')`;

function schema(): string {
  const boundaries = readFileSync(
    join(MIGRATIONS, '20261110124411_31_academic_version_intents.sql'),
    'utf8',
  );
  const guards = readFileSync(
    join(MIGRATIONS, '20261110121000_academic_version_boundaries.sql'),
    'utf8',
  );
  const between = (sql: string, from: string, to: string) => {
    const start = sql.indexOf(from);
    const end = sql.indexOf(to, start);
    if (start < 0 || end < 0) throw new Error(`missing section ${from}`);
    return sql.slice(start, end);
  };
  return [
    `CREATE ROLE anon; CREATE ROLE authenticated;
     CREATE TABLE public.tenants (id uuid PRIMARY KEY);
     CREATE TABLE public.organizations (id uuid PRIMARY KEY,
       tenant_id uuid NOT NULL REFERENCES public.tenants(id), UNIQUE (tenant_id, id));
     CREATE TABLE public.terms (id uuid PRIMARY KEY);
     CREATE TABLE public.facilities (id uuid PRIMARY KEY,
       tenant_id uuid NOT NULL REFERENCES public.tenants(id));`,
    readFileSync(
      join(MIGRATIONS, '20261110124353_timetable_versions_tables.sql'),
      'utf8',
    ),
    between(
      boundaries,
      'CREATE TABLE IF NOT EXISTS public.academic_resource_versions',
      'CREATE OR REPLACE FUNCTION public.academic_resource_version_insert_guard',
    ),
    between(
      guards,
      'CREATE OR REPLACE FUNCTION public.bp_academic_version_guard()',
      '-- ------',
    ),
    `CREATE TRIGGER academic_resource_versions_guard
       BEFORE UPDATE OR DELETE ON public.academic_resource_versions
       FOR EACH ROW EXECUTE FUNCTION public.bp_academic_version_guard();`,
  ].join('\n');
}

const SCOPES = [
  [TENANT, SCHOOL],
  [TENANT, SIBLING_SCHOOL],
  [OTHER_TENANT, OTHER_SCHOOL_OF_OTHER_TENANT],
  [OTHER_TENANT, SCHOOL],
];

function seedScopes(): string {
  const tenants = `INSERT INTO public.tenants VALUES ('${TENANT}'), ('${OTHER_TENANT}');
    INSERT INTO public.terms VALUES ('${uuid(8, 1)}');`;
  const schools = [
    [TENANT, SCHOOL],
    [TENANT, SIBLING_SCHOOL],
    [OTHER_TENANT, OTHER_SCHOOL_OF_OTHER_TENANT],
  ].map(
    ([t, o]) => `INSERT INTO public.organizations VALUES ('${o}', '${t}');`,
  );
  const facilities = FACILITIES.map(
    (f) =>
      `INSERT INTO public.facilities (id, tenant_id, organization_id) VALUES
        ('${String(f.id)}', '${String(f.tenant_id)}', ${f.organization_id ? text(f.organization_id) : 'NULL'});`,
  );
  return [tenants, ...schools, ...facilities].join('\n');
}

/** One policy and draft per tenant/school pair; reservations hang off drafts. */
function seedBookings(bookings: Booking[]): string {
  const out: string[] = SCOPES.map(
    ([t, o], i) =>
      `INSERT INTO public.timetable_policy_versions (id, tenant_id, organization_id,
         version_no, allocation_model, collision_rule, margin_before_min, margin_after_min,
         notice_minutes, custody_minutes, accommodation_version, max_slots_per_version,
         max_slots_per_request, intent_id, created_by)
       VALUES ('${uuid(9, i)}', '${t}', '${o}', 1, 'fixed_cohort', 'reject', 0, 0, 0, 1, 1,
         2000, 500, '${uuid(10, i)}', '${ACTOR}');`,
  );
  bookings.forEach((b) => {
    const tenant = b.tenant ?? TENANT;
    const school = b.school ?? SCHOOL;
    const scope = SCOPES.findIndex(([t, o]) => t === tenant && o === school);
    const version = versionId(b.n);
    out.push(`INSERT INTO public.timetable_versions (id, tenant_id, organization_id,
        period_id, state, name, school_timezone, policy_version_id, created_by)
      VALUES ('${version}', '${tenant}', '${school}', '${uuid(8, 1)}', 'draft',
        'Timetable', '${ZONE}', '${uuid(9, scope)}', '${ACTOR}');`);
    const own = b.withdrawal || b.releasedAt;
    let fact = 'NULL';
    if (own) {
      fact = text(uuid(11, b.n));
      const w = b.withdrawal ?? {
        recordedAt: b.releasedAt as string,
        effectiveAt: b.releasedAt as string,
      };
      out.push(`INSERT INTO public.timetable_withdrawals (id, tenant_id, organization_id,
          version_id, kind, effective_at, reason, actor_id, intent_id, created_at)
        VALUES (${fact}, '${tenant}', '${school}', '${version}', 'withdraw',
          ${text(w.effectiveAt)}, 'closed', '${ACTOR}', '${uuid(12, b.n)}', ${text(w.recordedAt)});`);
    }
    out.push(`INSERT INTO public.timetable_reservations (id, tenant_id, organization_id,
        version_id, slot_no, resource_kind, resource_id, during, released_at,
        released_by_fact_id, created_at)
      VALUES ('${bookingId(b.n)}', '${tenant}', '${school}', '${version}', ${b.n},
        '${b.kind ?? 'room'}', '${b.facility ?? ROOM}',
        tstzrange(${local(b.from)}, ${local(b.to)}, '[)'),
        ${b.releasedAt ? text(b.releasedAt) : 'NULL'},
        ${b.releasedAt ? fact : 'NULL'},
        ${text(b.createdAt ?? '2027-01-15T09:00:00Z')});`);
  });
  return out.join('\n');
}

function seedVersions(rows: Row[]): string {
  const linked = existsSync(LINK_MIGRATION);
  // Decoy rows of other scopes exist only for the double's predicate tests.
  return rows
    .filter((row) => row.tenant_id === TENANT && row.organization_id === SCHOOL)
    .map((row) => {
      const date = (row.effective_from as Date).toISOString().slice(0, 10);
      const columns: Record<string, string> = {
        id: text(row.id),
        tenant_id: text(row.tenant_id),
        organization_id: text(row.organization_id),
        resource_key: text(row.resource_key),
        version_no: String(row.version_no),
        name: text(row.name),
        resource_kind: text(row.resource_kind),
        capacity: String(row.capacity),
        effective_from: text(date),
        availability: text(JSON.stringify(row.availability)),
        safety_assertions: text(JSON.stringify(row.safety_assertions)),
        evidence_provenance: text(row.evidence_provenance),
        status: text(row.status),
        published_by: text(row.published_by),
        published_at: text((row.published_at as Date).toISOString()),
        intent_id: text(row.intent_id),
        intent_digest: text(row.intent_digest),
        ...(linked && row.facility_id
          ? { facility_id: text(row.facility_id) }
          : {}),
      };
      return `INSERT INTO public.academic_resource_versions (${Object.keys(columns).join(', ')})
        VALUES (${Object.values(columns).join(', ')});`;
    })
    .join('\n');
}

export type Step = { sql: string; values?: unknown[] };
export type Result = { rows?: Row[]; error?: string };

export function runSql(steps: Step[]): Result[] {
  return JSON.parse(
    execFileSync(process.execPath, [RUNNER], {
      input: JSON.stringify(steps),
      cwd: BACKEND,
      maxBuffer: 64 * 1024 * 1024,
    }).toString(),
  ) as Result[];
}

/** Base schema plus the link migration when it exists, then the scopes. */
export function databaseSteps(withLink = true): Step[] {
  const link =
    withLink && existsSync(LINK_MIGRATION)
      ? [{ sql: readFileSync(LINK_MIGRATION, 'utf8') }]
      : [];
  return [{ sql: schema() }, ...link, { sql: seedScopes() }];
}

const matches = (row: Row, where: Row) =>
  Object.entries(where).every(([key, value]) => row[key] === value);

const writes = () => ({
  create: jest.fn(),
  createMany: jest.fn(),
  update: jest.fn(),
  updateMany: jest.fn(),
  upsert: jest.fn(),
  delete: jest.fn(),
  deleteMany: jest.fn(),
});

export function world(
  options: { versions?: Row[]; bookings?: Booking[] } = {},
) {
  const versions = options.versions ?? [storedVersion()];
  const bookings = options.bookings ?? [];
  const queries: string[] = [];
  const findFirst = jest.fn(({ where }: { where: Row }) =>
    Promise.resolve(versions.find((row) => matches(row, where)) ?? null),
  );
  const create = jest.fn(({ data }: { data: Row }) => {
    const row: Row = {
      facility_id: null,
      ...data,
      id: uuid(5, versions.length + 1),
      published_at: new Date(CHANGED_AT),
    };
    versions.push(row);
    return Promise.resolve(row);
  });
  const updateMany = jest.fn(({ where, data }: { where: Row; data: Row }) => {
    const hit = versions.filter((row) => matches(row, where));
    hit.forEach((row) => Object.assign(row, data));
    return Promise.resolve({ count: hit.length });
  });
  const facilities = {
    ...writes(),
    findFirst: jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(FACILITIES.find((row) => matches(row, where)) ?? null),
    ),
  };
  const timetable = {
    timetable_reservations: writes(),
    timetable_versions: writes(),
    timetable_version_slots: writes(),
    timetable_withdrawals: writes(),
  };
  const $queryRaw = jest.fn((query: { text: string; values: unknown[] }) => {
    queries.push(query.text);
    const out = runSql([
      ...databaseSteps(),
      { sql: seedVersions(versions) },
      { sql: seedBookings(bookings) },
      { sql: 'BEGIN; SET TRANSACTION READ ONLY;' },
      { sql: query.text, values: query.values },
    ]);
    const errors = out.map((r) => r.error).filter(Boolean);
    if (errors.length) return Promise.reject(new Error(errors.join('; ')));
    return Promise.resolve(out[out.length - 1].rows ?? []);
  });
  const db: Record<string, unknown> = prismaDouble({
    academic_resource_versions: { findFirst, create, updateMany },
  });
  Object.assign(db, timetable, {
    facilities,
    $queryRaw,
    $executeRawUnsafe: jest.fn(),
    $queryRawUnsafe: jest.fn(),
  });
  return {
    db: db as never,
    versions,
    bookings,
    queries,
    create,
    updateMany,
    facilities,
    timetable,
    $queryRaw,
    $executeRaw: db.$executeRaw as jest.Mock,
  };
}

/** What a resource write answers, loosely typed so a missing field fails an assertion. */
export interface Answer {
  resource_key: string;
  version_no: number;
  facility_id?: string | null;
  revalidation?: {
    state: string;
    code?: string;
    as_of?: string;
    limit?: number;
    has_more?: boolean;
    bookings?: Array<{
      reservation_id: string;
      timetable_version_id: string;
      slot_no: number;
      facility_id: string;
      starts_at: string;
      ends_at: string;
      reasons: string[];
    }>;
  };
}
