import { ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { eraseClinicalRecords } from './gdpr-clinical-erasure.helper';

// Independent verification (2026-11-28) of the erasure restriction on a
// WHOLE-CHAIN PGlite database (every migration replayed, every trigger and
// foreign key active), running the shipped eraseClinicalRecords():
//  - tenant isolation: a tenant-B learner id smuggled into a tenant-A erasure
//    restricts and deletes nothing of tenant B (Prisma bypasses RLS, so the
//    helper's tenant predicate is the only boundary);
//  - atomicity: a failure later in the erasure transaction rolls the
//    restriction and the deletes back completely, and the next run completes
//    with the same outcome a clean first run has.
// Each Prisma call the helper makes is rendered to the SQL Prisma emits for it.

jest.setTimeout(300_000);

const WORKER = resolve(
  __dirname,
  '../../../supabase/migrations/tests/fixtures/pglite-whole-chain-query-worker.mjs',
);

type Row = Record<string, unknown>;

class PgWorker {
  private readonly child: ChildProcessWithoutNullStreams;
  private nextId = 0;
  private readonly pending = new Map<
    number,
    {
      ok: (r: { rows: Row[]; affected: number }) => void;
      fail: (e: Error) => void;
    }
  >();
  readonly ready: Promise<{ files: number; failures: unknown[] }>;

  constructor() {
    this.child = spawn(process.execPath, [WORKER], {
      cwd: resolve(__dirname, '../../..'),
    });
    let markReady: (v: {
      files: number;
      failures: unknown[];
    }) => void = () => {};
    this.ready = new Promise((ok) => (markReady = ok));
    createInterface({ input: this.child.stdout }).on('line', (line) => {
      const reply = JSON.parse(line) as {
        ready?: boolean;
        files?: number;
        failures?: unknown[];
        id: number;
        rows?: Row[];
        affected?: number;
        error?: string;
      };
      if (reply.ready) {
        markReady({ files: reply.files ?? 0, failures: reply.failures ?? [] });
        return;
      }
      const waiter = this.pending.get(reply.id);
      this.pending.delete(reply.id);
      if (reply.error) waiter?.fail(new Error(reply.error));
      else
        waiter?.ok({ rows: reply.rows ?? [], affected: reply.affected ?? 0 });
    });
  }

  run(kind: 'exec' | 'query', sql: string, params: unknown[] = []) {
    const id = (this.nextId += 1);
    return new Promise<{ rows: Row[]; affected: number }>((ok, fail) => {
      this.pending.set(id, { ok, fail });
      this.child.stdin.write(`${JSON.stringify({ id, kind, sql, params })}\n`);
    });
  }

  async query(sql: string, params: unknown[] = []) {
    return (await this.run('query', sql, params)).rows;
  }

  close() {
    this.child.stdin.end();
    return new Promise<void>((done) => this.child.on('close', () => done()));
  }
}

const IDENT = /^[a-z_]+$/;
const ident = (name: string) => {
  if (!IDENT.test(name)) throw new Error(`unsafe identifier ${name}`);
  return name;
};

/** The where shapes eraseClinicalRecords passes: equality, null, in, not null. */
function whereSql(where: Row, params: unknown[]): string {
  return Object.entries(where)
    .map(([key, value]) => {
      const col = ident(key);
      if (value === null) return `${col} IS NULL`;
      if (typeof value !== 'object') {
        params.push(value);
        return `${col} = $${params.length}`;
      }
      const ops = value as { in?: unknown[]; not?: unknown };
      if (ops.in) {
        params.push(ops.in);
        return `${col} = ANY($${params.length})`;
      }
      if ('not' in ops && ops.not === null) return `${col} IS NOT NULL`;
      throw new Error(`unsupported where ${key}`);
    })
    .join(' AND ');
}

function client(db: PgWorker) {
  const table = (name: string) => ({
    count: async ({ where }: { where: Row }) => {
      const params: unknown[] = [];
      const rows = await db.query(
        `SELECT count(*)::int AS n FROM public.${ident(name)} WHERE ${whereSql(where, params)}`,
        params,
      );
      return Number(rows[0].n);
    },
    deleteMany: async ({ where }: { where: Row }) => {
      const params: unknown[] = [];
      const { affected } = await db.run(
        'query',
        `DELETE FROM public.${ident(name)} WHERE ${whereSql(where, params)}`,
        params,
      );
      return { count: affected };
    },
  });
  return {
    clinic_visits: table('clinic_visits'),
    student_medical_records: table('student_medical_records'),
    immunization_records: table('immunization_records'),
    $executeRaw: async (strings: readonly string[], ...values: unknown[]) => {
      const params: unknown[] = [];
      let text = '';
      strings.forEach((part, i) => {
        text += part;
        if (i < values.length) {
          const v = values[i];
          params.push(v instanceof Date ? v.toISOString() : v);
          text += `$${params.length}`;
        }
      });
      return (await db.run('query', text, params)).affected;
    },
  };
}

const HEX = 'b'.repeat(64);

describe('erasure restriction: tenant isolation and atomicity (independent verification)', () => {
  const db = new PgWorker();
  const prisma = client(db);
  const ids: Record<string, string> = {};
  const NOW = new Date('2026-11-28T10:00:00Z');

  /** Parent rows only: every NOT NULL column without a default gets a placeholder. */
  async function fill(tableName: string, values: Row) {
    const cols = await db.query(
      `SELECT column_name, data_type FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = $1 AND is_nullable = 'NO'
          AND column_default IS NULL AND is_generated = 'NEVER'`,
      [tableName],
    );
    const row: Row = { ...values };
    for (const c of cols) {
      const name = c.column_name as string;
      if (name in row) continue;
      const type = c.data_type as string;
      row[name] =
        type === 'uuid'
          ? randomUUID()
          : type === 'date'
            ? '2015-01-01'
            : type.startsWith('timestamp')
              ? new Date().toISOString()
              : type === 'boolean'
                ? false
                : ['integer', 'smallint', 'bigint', 'numeric'].includes(type)
                  ? 1
                  : type.startsWith('json') || type === 'ARRAY'
                    ? '{}'
                    : 'x';
    }
    const keys = Object.keys(row).map(ident);
    await db.query(
      `INSERT INTO public.${ident(tableName)} (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})`,
      keys.map((k) => row[k]),
    );
  }

  async function visit(
    label: string,
    tenant: string,
    school: string,
    student: string,
    guarded: boolean,
  ) {
    const [row] = await db.query(
      `INSERT INTO public.clinic_visits (tenant_id, organization_id, student_id, complaint)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [ids[tenant], ids[school], ids[student], label],
    );
    ids[label] = row.id as string;
    if (guarded) {
      await db.query(
        `INSERT INTO public.clinic_visit_intents (tenant_id, organization_id, visit_id, operation, actor_id, intent_id, effect_digest)
         VALUES ($1, $2, $3, 'create', $4, $5, $6)`,
        [ids[tenant], ids[school], ids[label], randomUUID(), randomUUID(), HEX],
      );
    }
  }

  const snapshot = () =>
    db.query(
      `SELECT cv.complaint, cv.restriction_reason,
              (SELECT count(*)::int FROM public.clinic_visit_intents i WHERE i.visit_id = cv.id) AS intents
         FROM public.clinic_visits cv WHERE cv.tenant_id = ANY($1) ORDER BY cv.complaint`,
      [[ids.tenantA, ids.tenantB]],
    );

  beforeAll(async () => {
    const { files, failures } = await db.ready;
    expect(files).toBeGreaterThan(600);
    expect(failures).toEqual([]);
    for (const k of [
      'tenantA',
      'tenantB',
      'schoolA',
      'schoolB',
      'learnerA',
      'learnerB',
    ])
      ids[k] = randomUUID();
    await db.run('exec', 'SET session_replication_role = replica');
    for (const [t, s, l] of [
      ['tenantA', 'schoolA', 'learnerA'],
      ['tenantB', 'schoolB', 'learnerB'],
    ]) {
      await fill('tenants', { id: ids[t], slug: `t-${ids[t]}` });
      await fill('organizations', {
        id: ids[s],
        tenant_id: ids[t],
        type: 'school',
      });
      await fill('students', {
        id: ids[l],
        tenant_id: ids[t],
        organization_id: ids[s],
        admission_number: `adm-${ids[l]}`,
      });
    }
    await db.run('exec', 'SET session_replication_role = origin');
    await visit('a-guarded', 'tenantA', 'schoolA', 'learnerA', true);
    await visit('a-plain', 'tenantA', 'schoolA', 'learnerA', false);
    await visit('b-guarded', 'tenantB', 'schoolB', 'learnerB', true);
    await visit('b-plain', 'tenantB', 'schoolB', 'learnerB', false);
  });

  afterAll(async () => db.close());

  const initial = [
    { complaint: 'a-guarded', restriction_reason: null, intents: 1 },
    { complaint: 'a-plain', restriction_reason: null, intents: 0 },
    { complaint: 'b-guarded', restriction_reason: null, intents: 1 },
    { complaint: 'b-plain', restriction_reason: null, intents: 0 },
  ];

  it('a failure later in the erasure transaction rolls the restriction and the delete back', async () => {
    expect(await snapshot()).toEqual(initial);
    await db.run('exec', 'BEGIN');
    const inside = await eraseClinicalRecords(
      prisma,
      ids.tenantA,
      [ids.learnerA],
      NOW,
    );
    expect(inside.clinicVisitsRestricted).toBe(1);
    expect(inside.clinicVisitsErased).toBe(1);
    // A later step of the same transaction fails (consents, audit, ...).
    await expect(db.query('SELECT 1 / 0')).rejects.toThrow(/division by zero/);
    await db.run('exec', 'ROLLBACK');
    expect(await snapshot()).toEqual(initial);
  });

  it('a tenant-B learner id inside a tenant-A erasure touches nothing of tenant B; the retried run completes', async () => {
    await db.run('exec', 'BEGIN');
    const out = await eraseClinicalRecords(
      prisma,
      ids.tenantA,
      [ids.learnerA, ids.learnerB],
      NOW,
    );
    await db.run('exec', 'COMMIT');
    expect(out).toEqual({
      medicalRecordsErased: 0,
      clinicVisitsErased: 1,
      clinicVisitsRestricted: 1,
      immunizationRecordsErased: 0,
    });
    expect(await snapshot()).toEqual([
      {
        complaint: 'a-guarded',
        restriction_reason: 'ERASURE_GUARDED_HISTORY',
        intents: 1,
      },
      { complaint: 'b-guarded', restriction_reason: null, intents: 1 },
      { complaint: 'b-plain', restriction_reason: null, intents: 0 },
    ]);
  });
});
