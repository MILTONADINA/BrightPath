import { ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { NotFoundException } from '@nestjs/common';
import { eraseClinicalRecords } from './gdpr-clinical-erasure.helper';
import { listClinicVisits } from '../clinic-visits/clinic-visits-list.helper';
import { getScopedClinicVisitStatistics } from '../clinic-visits/clinic-visits-statistics.helper';
import { findLiveClinicVisit } from '../clinic-visits/clinic-visit-organization-scope.helper';
import { findReplayedVisit } from '../clinic-visits/clinic-visit-intent.helper';
import { upsertClinicVisitById } from '../clinic-visits/clinic-visits.helpers';
import { assertRowInTenant } from '../sync/sync-tenant-scope.helper';

// Data rights, owner decision 2026-11-28 (feature 83 FR-013; feature 07 "history
// retained, never cascade-deleted"; migration 20261128103000): erasure of a
// learner with clinic history completes by RESTRICTING every visit that has a
// clinic_visit_versions or clinic_visit_intents row, and deletes only a visit
// with no guarded history. Executed on a WHOLE-CHAIN PGlite database (every
// migration replayed, every trigger and foreign key active). The shipped
// eraseClinicalRecords() and the shipped clinic read helpers run unchanged;
// each Prisma call they make is rendered to the SQL Prisma emits for it.
//
// Mutation proofs: make eraseClinicalRecords delete every visit again and the
// erasure fails on "clinic visit intents are append-only"; drop restricted_at
// from one read and that read returns the erased learner's visits.

jest.setTimeout(300_000);

const WORKER = resolve(
  __dirname,
  '../../../supabase/migrations/tests/fixtures/pglite-whole-chain-query-worker.mjs',
);

type Row = Record<string, unknown>;

class PgError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

/** The whole-chain PGlite database in a child process. */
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
        code?: string;
      };
      if (reply.ready) {
        markReady({ files: reply.files ?? 0, failures: reply.failures ?? [] });
        return;
      }
      const waiter = this.pending.get(reply.id);
      this.pending.delete(reply.id);
      if (reply.error) waiter?.fail(new PgError(reply.error, reply.code));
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

// ---------------------------------------------------------------------------
// Prisma call -> SQL, for the shapes the helpers under test use.
// ---------------------------------------------------------------------------

const IDENT = /^[a-z_]+$/;
const ident = (name: string) => {
  if (!IDENT.test(name)) throw new Error(`unsafe identifier ${name}`);
  return name;
};

function whereSql(where: Row, params: unknown[]): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(where)) {
    if (value === undefined) continue;
    const col = ident(key);
    if (value === null) {
      parts.push(`${col} IS NULL`);
    } else if (value instanceof Date || typeof value !== 'object') {
      params.push(value instanceof Date ? value.toISOString() : value);
      parts.push(`${col} = $${params.length}`);
    } else {
      const ops = value as Row;
      for (const [op, operand] of Object.entries(ops)) {
        if (op === 'in') {
          params.push(operand);
          parts.push(`${col} = ANY($${params.length})`);
        } else if (op === 'not' && operand === null) {
          parts.push(`${col} IS NOT NULL`);
        } else if (op === 'gte' || op === 'lte') {
          params.push(
            operand instanceof Date ? operand.toISOString() : operand,
          );
          parts.push(`${col} ${op === 'gte' ? '>=' : '<='} $${params.length}`);
        } else {
          throw new Error(`unsupported where operator ${key}.${op}`);
        }
      }
    }
  }
  return parts.length ? parts.join(' AND ') : 'TRUE';
}

const DATE_COLUMNS = [
  'visit_date',
  'created_at',
  'updated_at',
  'deleted_at',
  'restricted_at',
];

/** Prisma hands back Date objects; JSON from the worker carries strings. */
function revive(row: Row): Row {
  const out: Row = { ...row };
  for (const c of DATE_COLUMNS) {
    if (typeof out[c] === 'string') out[c] = new Date(out[c] as string);
  }
  if (typeof out.visit_time === 'string') {
    out.visit_time = new Date(`1970-01-01T${out.visit_time as string}Z`);
  }
  return out;
}

function delegate(db: PgWorker, table: string) {
  const t = `public.${ident(table)}`;
  const find = async (args: {
    where?: Row;
    select?: Row;
    take?: number;
    skip?: number;
  }) => {
    const params: unknown[] = [];
    const cols = args.select
      ? Object.keys(args.select).map(ident).join(', ')
      : '*';
    let sql = `SELECT ${cols} FROM ${t} WHERE ${whereSql(args.where ?? {}, params)} ORDER BY id`;
    if (args.take !== undefined) sql += ` LIMIT ${Number(args.take)}`;
    if (args.skip !== undefined) sql += ` OFFSET ${Number(args.skip)}`;
    return (await db.query(sql, params)).map(revive);
  };
  return {
    findMany: find,
    findFirst: async (args: { where?: Row; select?: Row }) =>
      (await find({ ...args, take: 1 }))[0] ?? null,
    count: async (args: { where?: Row }) => {
      const params: unknown[] = [];
      const rows = await db.query(
        `SELECT count(*)::int AS n FROM ${t} WHERE ${whereSql(args.where ?? {}, params)}`,
        params,
      );
      return Number(rows[0].n);
    },
    deleteMany: async (args: { where: Row }) => {
      const params: unknown[] = [];
      const { affected } = await db.run(
        'query',
        `DELETE FROM ${t} WHERE ${whereSql(args.where, params)}`,
        params,
      );
      return { count: affected };
    },
  };
}

/** Prisma.sql / $executeRaw tagged template -> positional SQL. */
function renderTemplate(strings: readonly string[], values: unknown[]) {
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
  return { text, params };
}

function client(db: PgWorker) {
  const c = {
    clinic_visits: delegate(db, 'clinic_visits'),
    student_medical_records: delegate(db, 'student_medical_records'),
    immunization_records: delegate(db, 'immunization_records'),
    students: delegate(db, 'students'),
    classes: delegate(db, 'classes'),
    $executeRaw: async (strings: readonly string[], ...values: unknown[]) => {
      const { text, params } = renderTemplate(strings, values);
      return (await db.run('query', text, params)).affected;
    },
    // listClinicVisits reads inside a RepeatableRead snapshot transaction; the
    // worker is one connection, so the callback runs on the same client.
    $transaction: async <T>(fn: (tx: typeof c) => Promise<T>) => fn(c),
  };
  return c;
}

// ---------------------------------------------------------------------------

const HEX = 'a'.repeat(64);

describe('erasure restricts guarded clinic history on a whole-chain database', () => {
  const db = new PgWorker();
  const prisma = client(db);
  const ids: Record<string, string> = {};
  const scope = () => ({ tenantWide: false, organizationIds: [ids.school] });

  /** The erasure transaction as the service runs it: all or nothing. */
  async function erase(studentIds: string[]) {
    await db.run('exec', 'BEGIN');
    try {
      const out = await eraseClinicalRecords(
        prisma,
        ids.tenant,
        studentIds,
        new Date('2026-11-28T10:00:00Z'),
      );
      await db.run('exec', 'COMMIT');
      return out;
    } catch (error) {
      await db.run('exec', 'ROLLBACK');
      throw error;
    }
  }

  /** Parent rows only: every NOT NULL column without a default gets a placeholder. */
  async function fill(table: string, values: Row) {
    const cols = await db.query(
      `SELECT column_name, data_type FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = $1 AND is_nullable = 'NO'
          AND column_default IS NULL AND is_generated = 'NEVER'`,
      [table],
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
                  : type === 'jsonb' || type === 'json'
                    ? '{}'
                    : type === 'ARRAY'
                      ? '{}'
                      : 'x';
    }
    const keys = Object.keys(row).map(ident);
    await db.query(
      `INSERT INTO public.${ident(table)} (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})`,
      keys.map((k) => row[k]),
    );
  }

  async function snapshot() {
    return db.query(
      `SELECT cv.id, cv.student_id, cv.complaint, cv.restriction_reason,
              cv.restricted_at IS NOT NULL AS restricted,
              (SELECT count(*)::int FROM public.clinic_visit_versions v WHERE v.visit_id = cv.id) AS versions,
              (SELECT count(*)::int FROM public.clinic_visit_intents i WHERE i.visit_id = cv.id) AS intents,
              (SELECT count(*)::int FROM public.clinic_visit_items it WHERE it.visit_id = cv.id) AS items
         FROM public.clinic_visits cv WHERE cv.tenant_id = $1 ORDER BY cv.complaint`,
      [ids.tenant],
    );
  }

  beforeAll(async () => {
    const { files, failures } = await db.ready;
    expect(files).toBeGreaterThan(600);
    expect(failures).toEqual([]);
    for (const k of ['tenant', 'school', 'learner', 'other', 'nurse'])
      ids[k] = randomUUID();
    await db.run('exec', 'SET session_replication_role = replica');
    await fill('tenants', { id: ids.tenant, slug: `t-${ids.tenant}` });
    await fill('organizations', {
      id: ids.school,
      tenant_id: ids.tenant,
      type: 'school',
    });
    for (const s of ['learner', 'other']) {
      await fill('students', {
        id: ids[s],
        tenant_id: ids.tenant,
        organization_id: ids.school,
        admission_number: `adm-${ids[s]}`,
      });
    }
    await db.run('exec', 'SET session_replication_role = origin');
    const visit = async (label: string, student: string) => {
      const [row] = await db.query(
        `INSERT INTO public.clinic_visits (tenant_id, organization_id, student_id, complaint)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [ids.tenant, ids.school, ids[student], label],
      );
      ids[label] = row.id as string;
    };
    const intent = (label: string) =>
      db.query(
        `INSERT INTO public.clinic_visit_intents (tenant_id, organization_id, visit_id, operation, actor_id, intent_id, effect_digest)
         VALUES ($1, $2, $3, 'create', $4, $5, $6)`,
        [ids.tenant, ids.school, ids[label], ids.nurse, randomUUID(), HEX],
      );
    // The erased learner: an API-created visit (intent, no version), a corrected
    // visit (intent and version) and a legacy visit with no guarded history.
    await visit('a-intent-only', 'learner');
    await intent('a-intent-only');
    await db.query(
      `INSERT INTO public.clinic_visit_items (tenant_id, organization_id, visit_id, kind, content)
       VALUES ($1, $2, $3, 'diagnosis', 'migraine')`,
      [ids.tenant, ids.school, ids['a-intent-only']],
    );
    await visit('a-versioned', 'learner');
    await intent('a-versioned');
    await db.query(
      `INSERT INTO public.clinic_visit_versions (tenant_id, organization_id, visit_id, version_no, actor_id, reason, content)
       VALUES ($1, $2, $3, 1, $4, 'recorded', '{"complaint":"a-versioned"}'::jsonb)`,
      [ids.tenant, ids.school, ids['a-versioned'], ids.nurse],
    );
    await visit('a-unguarded', 'learner');
    // Another learner of the same school, never erased.
    await visit('b-other-learner', 'other');
    await intent('b-other-learner');
  });

  afterAll(async () => db.close());

  it('the erasure completes: guarded visits are restricted, kept with their history, and only the unguarded visit is deleted', async () => {
    const out = await erase([ids.learner]);
    expect(out).toEqual({
      medicalRecordsErased: 0,
      clinicVisitsErased: 1,
      clinicVisitsRestricted: 2,
      immunizationRecordsErased: 0,
    });
    expect(await snapshot()).toEqual([
      expect.objectContaining({
        complaint: 'a-intent-only',
        restricted: true,
        restriction_reason: 'ERASURE_GUARDED_HISTORY',
        versions: 0,
        intents: 1,
        items: 1,
      }),
      expect.objectContaining({
        complaint: 'a-versioned',
        restricted: true,
        restriction_reason: 'ERASURE_GUARDED_HISTORY',
        versions: 1,
        intents: 1,
      }),
      expect.objectContaining({
        complaint: 'b-other-learner',
        restricted: false,
        restriction_reason: null,
        intents: 1,
      }),
    ]);
  });

  it('a second erasure run is a no-op', async () => {
    const before = await snapshot();
    const out = await erase([ids.learner]);
    expect(out).toEqual({
      medicalRecordsErased: 0,
      clinicVisitsErased: 0,
      clinicVisitsRestricted: 2,
      immunizationRecordsErased: 0,
    });
    expect(await snapshot()).toEqual(before);
  });

  it('the append-only guards still refuse an ordinary update or delete of the history, and the restricted visit is frozen', async () => {
    const refused = async (sql: string, params: unknown[]) => {
      try {
        await db.query(sql, params);
      } catch (error) {
        return error as PgError;
      }
      throw new Error(`not refused: ${sql}`);
    };
    const v = ids['a-versioned'];
    for (const [sql, message] of [
      [
        'UPDATE public.clinic_visit_versions SET reason = $2 WHERE visit_id = $1',
        /clinic visit versions are append-only/,
      ],
      [
        'DELETE FROM public.clinic_visit_versions WHERE visit_id = $1 AND $2::text IS NOT NULL',
        /clinic visit versions are append-only/,
      ],
      [
        'UPDATE public.clinic_visit_intents SET operation = $2 WHERE visit_id = $1',
        /clinic visit intents are append-only/,
      ],
      [
        'UPDATE public.clinic_visits SET restricted_at = NULL, restriction_reason = NULL WHERE id = $1 AND $2::text IS NOT NULL',
        /clinic_visits\.restricted/,
      ],
      [
        'UPDATE public.clinic_visits SET complaint = $2 WHERE id = $1',
        /clinic_visits\.restricted/,
      ],
    ] as const) {
      const error = await refused(sql, [v, 'update']);
      expect(error.code).toBe('23514');
      expect(error.message).toMatch(message);
    }
  });

  it('every clinic read returns nothing for the erased learner and is unchanged for another learner', async () => {
    const list = (studentId: string) =>
      listClinicVisits(prisma, ids.tenant, { studentId }, scope());
    expect((await list(ids.learner)).meta.total).toBe(0);
    expect((await list(ids.learner)).data).toEqual([]);
    const other = await list(ids.other);
    expect(other.data.map((r) => r.id)).toEqual([ids['b-other-learner']]);

    // The tenant-wide list and the statistics report see only the other learner.
    const all = await listClinicVisits(prisma, ids.tenant, {}, scope());
    expect(all.data.map((r) => r.id)).toEqual([ids['b-other-learner']]);
    const stats = await getScopedClinicVisitStatistics(
      prisma,
      ids.tenant,
      scope(),
    );
    expect(stats).toEqual({
      totalVisits: 1,
      byComplaint: { 'b-other-learner': 1 },
      referrals: 0,
    });

    for (const label of ['a-intent-only', 'a-versioned']) {
      const id = ids[label];
      await expect(
        findLiveClinicVisit(prisma, ids.tenant, id),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        findReplayedVisit(prisma, ids.tenant, id),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        upsertClinicVisitById(prisma, ids.tenant, ids.school, id, {
          complaint: 'x',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        assertRowInTenant(prisma, 'clinic_visits', id, ids.tenant),
      ).rejects.toBeInstanceOf(NotFoundException);
    }
    // The untouched learner's visit is still found by every lookup.
    const b = ids['b-other-learner'];
    await expect(
      findLiveClinicVisit(prisma, ids.tenant, b),
    ).resolves.toMatchObject({ id: b });
    await expect(
      findReplayedVisit(prisma, ids.tenant, b),
    ).resolves.toMatchObject({ id: b });
    await expect(
      assertRowInTenant(prisma, 'clinic_visits', b, ids.tenant),
    ).resolves.toBeUndefined();
  });

  it('a TRUNCATE of either history table is refused and the restricted history survives', async () => {
    for (const table of ['clinic_visit_versions', 'clinic_visit_intents']) {
      await expect(
        db.query(`TRUNCATE public.${table} CASCADE`),
      ).rejects.toMatchObject({ code: '23514' });
    }
    const [row] = await db.query(
      `SELECT (SELECT count(*)::int FROM public.clinic_visit_versions WHERE tenant_id = $1) AS versions,
              (SELECT count(*)::int FROM public.clinic_visit_intents WHERE tenant_id = $1) AS intents`,
      [ids.tenant],
    );
    expect(row).toEqual({ versions: 1, intents: 3 });
  });
});
