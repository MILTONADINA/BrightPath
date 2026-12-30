import { ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { PrismaService } from '../prisma/prisma.service';
import { pullOfflineTable, pullOfflineTombstones } from './sync-pull.util';
import { SyncHelperService } from './sync-helper.service';

// FR-028 / FR-016 real-database proof (CTO 09:35): the school-bound pull SQL is
// executed against real Postgres tables holding TWO schools of one tenant (and
// a third school of another tenant), and the result never carries another
// school's row. The SQL is the exact text and parameters the service sends to
// Prisma $queryRaw, rendered the way Prisma renders it.

const TENANT = '99999999-9999-4999-8999-999999999999';
const OTHER_TENANT = '88888888-8888-4888-8888-888888888888';
const SCHOOL_A = '11111111-1111-4111-8111-111111111111';
const SCHOOL_B = '22222222-2222-4222-8222-222222222222';
const SCHOOL_OTHER_TENANT = '33333333-3333-4333-8333-333333333333';
const SINCE = new Date('2026-08-01T00:00:00Z');
const RECENT = '2026-09-01T00:00:00Z';
const OLD = '2026-01-01T00:00:00Z';

interface SqlFragment {
  strings: readonly string[];
  values: readonly unknown[];
}

function isSql(value: unknown): value is SqlFragment {
  return (
    typeof value === 'object' &&
    value !== null &&
    'strings' in value &&
    'values' in value
  );
}

function render(
  strings: readonly string[],
  values: readonly unknown[],
  params: unknown[] = [],
): string {
  let text = '';
  strings.forEach((part, i) => {
    text += part;
    if (i >= values.length) return;
    const value = values[i];
    if (isSql(value)) {
      text += render(value.strings, value.values, params);
    } else {
      params.push(value);
      text += `$${params.length}`;
    }
  });
  return text;
}

const SCHEMA = `
  CREATE TABLE students (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL,
    admission_number text, first_name text, last_name text, current_status text,
    updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz
  );
  CREATE TABLE classes (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL,
    name text, is_active boolean NOT NULL DEFAULT true,
    updated_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE staff (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL,
    user_id uuid, staff_number text, designation text, department text,
    updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz
  );
  CREATE TABLE subjects (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL, name text,
    updated_at timestamptz NOT NULL DEFAULT now()
  );
`;

const WORKER = resolve(
  __dirname,
  '../../../supabase/migrations/tests/fixtures/pglite-query-worker.mjs',
);

/** A PGlite instance in a child process (Jest cannot load PGlite in-process). */
class PgWorker {
  private readonly child: ChildProcessWithoutNullStreams;
  private nextId = 0;
  private readonly pending = new Map<
    number,
    { resolve: (rows: unknown[]) => void; reject: (e: Error) => void }
  >();

  constructor() {
    this.child = spawn(process.execPath, [WORKER], {
      cwd: resolve(__dirname, '../../..'),
    });
    createInterface({ input: this.child.stdout }).on('line', (line) => {
      const reply = JSON.parse(line) as {
        id: number;
        rows?: unknown[];
        error?: string;
      };
      const waiter = this.pending.get(reply.id);
      this.pending.delete(reply.id);
      if (reply.error) waiter?.reject(new Error(reply.error));
      else waiter?.resolve(reply.rows ?? []);
    });
  }

  private send(kind: 'exec' | 'query', sql: string, params: unknown[] = []) {
    const id = (this.nextId += 1);
    return new Promise<unknown[]>((ok, fail) => {
      this.pending.set(id, { resolve: ok, reject: fail });
      this.child.stdin.write(`${JSON.stringify({ id, kind, sql, params })}\n`);
    });
  }

  exec(sql: string) {
    return this.send('exec', sql);
  }

  query(sql: string, params: unknown[] = []) {
    return this.send('query', sql, params);
  }

  close() {
    this.child.stdin.end();
    return new Promise<void>((done) => this.child.on('close', () => done()));
  }
}

// Starting PGlite in the worker process takes seconds (measured 17 s on a loaded
// host), far past Jest's 5 s default for the beforeAll hook; the sibling PGlite
// repo-contract suites set the same allowance.
jest.setTimeout(120_000);

let n = 0;
const uuid = (): string =>
  `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;

describe('FR-028 school-bound pull executed against real Postgres (PGlite worker)', () => {
  let db: PgWorker;
  let prisma: PrismaService;
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    db = new PgWorker();
    await db.exec(SCHEMA);
    const seed = async (
      table: 'students' | 'classes' | 'staff',
      label: string,
      tenant: string,
      school: string,
      extra = '',
      updated = RECENT,
    ) => {
      const id = uuid();
      ids[label] = id;
      await db.query(
        `INSERT INTO ${table} (id, tenant_id, organization_id, updated_at${extra ? ', ' + extra.split('=')[0] : ''})
         VALUES ($1, $2, $3, $4${extra ? ', ' + extra.split('=')[1] : ''})`,
        [id, tenant, school, updated],
      );
    };
    await seed('students', 'studentA', TENANT, SCHOOL_A);
    await seed('students', 'studentB', TENANT, SCHOOL_B);
    await seed(
      'students',
      'studentOtherTenant',
      OTHER_TENANT,
      SCHOOL_OTHER_TENANT,
    );
    await seed('students', 'studentAOld', TENANT, SCHOOL_A, '', OLD);
    await seed(
      'students',
      'studentAGone',
      TENANT,
      SCHOOL_A,
      'deleted_at=now()',
    );
    await seed(
      'students',
      'studentBGone',
      TENANT,
      SCHOOL_B,
      'deleted_at=now()',
    );
    await seed('classes', 'classA', TENANT, SCHOOL_A);
    await seed('classes', 'classB', TENANT, SCHOOL_B);
    await seed('classes', 'classAGone', TENANT, SCHOOL_A, 'is_active=false');
    await seed('classes', 'classBGone', TENANT, SCHOOL_B, 'is_active=false');
    await seed('staff', 'staffA', TENANT, SCHOOL_A);
    await seed('staff', 'staffB', TENANT, SCHOOL_B);
    await db.query(
      `INSERT INTO subjects (id, tenant_id, name) VALUES ($1, $2, 'Maths'), ($3, $4, 'Other')`,
      [uuid(), TENANT, uuid(), OTHER_TENANT],
    );
    prisma = {
      $queryRaw: (strings: readonly string[], ...values: unknown[]) => {
        const params: unknown[] = [];
        const text = render(strings, values, params);
        return db.query(text, params);
      },
    } as unknown as PrismaService;
  });

  afterAll(async () => db.close());

  const only = (school: string) => ({
    tenantWide: false,
    organizationIds: [school],
  });
  const idsOf = (rows: unknown[]) =>
    (rows as Array<{ id: string }>).map((r) => r.id).sort();

  it('FR-028: a school-A pack of students/classes/staff carries only school-A rows (no school-B and no other-tenant row)', async () => {
    const students = idsOf(
      await pullOfflineTable(prisma, 'students', TENANT, null, only(SCHOOL_A)),
    );
    const classes = idsOf(
      await pullOfflineTable(prisma, 'classes', TENANT, null, only(SCHOOL_A)),
    );
    const staff = idsOf(
      await pullOfflineTable(prisma, 'staff', TENANT, null, only(SCHOOL_A)),
    );

    expect(students).toEqual([ids.studentA, ids.studentAOld].sort());
    expect(classes).toEqual([ids.classA]);
    expect(staff).toEqual([ids.staffA]);
    for (const leaked of [
      ids.studentB,
      ids.studentBGone,
      ids.studentOtherTenant,
      ids.classB,
      ids.staffB,
    ]) {
      expect([...students, ...classes, ...staff]).not.toContain(leaked);
    }
  });

  it('FR-028: the school-B pack is the mirror image', async () => {
    const students = idsOf(
      await pullOfflineTable(prisma, 'students', TENANT, null, only(SCHOOL_B)),
    );
    expect(students).toEqual([ids.studentB]);
  });

  it('FR-016: an incremental pull honours the cursor checkpoint and still stays inside one school', async () => {
    const students = idsOf(
      await pullOfflineTable(prisma, 'students', TENANT, SINCE, only(SCHOOL_A)),
    );
    expect(students).toEqual([ids.studentA]);
  });

  it('FR-028: tombstones are school-bound too (a school-B deletion never reaches a school-A device)', async () => {
    const gone = await pullOfflineTombstones(
      prisma,
      'students',
      TENANT,
      SINCE,
      only(SCHOOL_A),
    );
    expect(gone).toEqual([ids.studentAGone]);
    const goneClasses = await pullOfflineTombstones(
      prisma,
      'classes',
      TENANT,
      SINCE,
      only(SCHOOL_A),
    );
    expect(goneClasses).toEqual([ids.classAGone]);
  });

  it('FR-028: a school in another tenant yields nothing, and the tenant predicate still holds for a tenant-wide scope', async () => {
    expect(
      await pullOfflineTable(
        prisma,
        'students',
        TENANT,
        null,
        only(SCHOOL_OTHER_TENANT),
      ),
    ).toEqual([]);
    const wide = idsOf(
      await pullOfflineTable(prisma, 'students', TENANT, null, {
        tenantWide: true,
        organizationIds: [],
      }),
    );
    expect(wide).not.toContain(ids.studentOtherTenant);
  });

  it('FR-028: subjects are tenant reference data (no school column) and stay tenant-scoped', async () => {
    const subjects = await pullOfflineTable(
      prisma,
      'subjects',
      TENANT,
      null,
      only(SCHOOL_A),
    );
    expect(subjects).toHaveLength(1);
  });

  it('FR-028: the service entry point resolves exactly one school and queries through it', async () => {
    const helper = new SyncHelperService(prisma);
    const rows = await helper.queryTableSafe(
      'students',
      TENANT,
      null,
      only(SCHOOL_B),
    );
    expect(idsOf(rows)).toEqual([ids.studentB]);
  });
});
