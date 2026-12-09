import { ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { Test } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { GdprErasureService } from './gdpr-erasure.service';
import { GdprDataService } from './gdpr-data.service';
import { MedicalRecordsEncryptionService } from '../medical-records/medical-records-encryption.service';
import { PrismaService } from '../prisma/prisma.service';
import { rightsCaseDedupeKey } from '../privacy-rights/rights-case-policy.helper';

// Finding C1 of docs/evidence/gdpr-clinical-erasure-verification-20261128.md:
// a second POST /gdpr/data-erasure on the same approved case must tell the same
// truth as the first. Feature 83 (features/feature-83-security-privacy-telemetry.md,
// Failure Modes): "Lost response on decision | Idempotent replay | Same
// decision", and "Audit writes are atomic with the mutation
// (BP-AUDIT-ATOMICITY-001)". The recorded outcome of a fulfilled case, not a
// recount, is the source of truth: before this fix the re-run found no learner
// rows (anonymizeStudentRecords nulls students.profile_id), reported
// clinical_history 0, dropped the restriction clause and wrote a second,
// different completion audit row.
//
// The access export (feature 83 FR-015 / US-83.8): "the verified subject with a
// legal hold MUST receive a copy-by-copy completed or lawful-restriction
// receipt", "receipt lists completed and restricted copies". After the erasure
// the export must say that restricted clinical history exists and why, without
// any of its content.
//
// The SHIPPED GdprErasureService and GdprDataService run end to end on a WHOLE-CHAIN PGlite
// database (every migration replayed, every trigger and foreign key active).
// Each Prisma delegate call it makes is rendered to the SQL Prisma emits for
// it; raw queries go through Prisma.sql itself.

jest.setTimeout(300_000);

const WORKER = resolve(
  __dirname,
  '../../../supabase/migrations/tests/fixtures/pglite-whole-chain-query-worker.mjs',
);

type Row = Record<string, unknown>;
type Result = { rows: Row[]; affected: number };

class PgError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

class PgWorker {
  private readonly child: ChildProcessWithoutNullStreams;
  private nextId = 0;
  private readonly pending = new Map<
    number,
    { ok: (r: Result) => void; fail: (e: Error) => void }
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
      const reply = JSON.parse(line) as Row & { id: number };
      if (reply.ready) {
        markReady({
          files: Number(reply.files ?? 0),
          failures: (reply.failures as unknown[]) ?? [],
        });
        return;
      }
      const waiter = this.pending.get(reply.id);
      this.pending.delete(reply.id);
      if (reply.error)
        waiter?.fail(new PgError(String(reply.error), reply.code as string));
      else
        waiter?.ok({
          rows: (reply.rows as Row[]) ?? [],
          affected: Number(reply.affected ?? 0),
        });
    });
  }

  run(kind: 'exec' | 'query', sql: string, params: unknown[] = []) {
    const id = (this.nextId += 1);
    return new Promise<Result>((ok, fail) => {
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
// Prisma delegate call -> SQL, for the shapes the erasure path uses.
// ---------------------------------------------------------------------------

const IDENT = /^[a-z_]+$/;
const ident = (name: string) => {
  if (!IDENT.test(name)) throw new Error(`unsafe identifier ${name}`);
  return name;
};
const TABLES: Record<string, string> = { auth_users: 'auth.users' };
const tableOf = (model: string) => TABLES[model] ?? `public.${ident(model)}`;

const param = (v: unknown) =>
  v instanceof Date
    ? v.toISOString()
    : v !== null && typeof v === 'object' && !Array.isArray(v)
      ? JSON.stringify(v)
      : v;

function whereSql(where: Row, params: unknown[]): string {
  const parts: string[] = [];
  const push = (v: unknown) => {
    params.push(param(v));
    return `$${params.length}`;
  };
  for (const [key, value] of Object.entries(where)) {
    if (value === undefined) continue;
    if (key === 'OR' || key === 'AND') {
      const subs = (value as Row[]).map((w) => `(${whereSql(w, params)})`);
      parts.push(`(${subs.join(key === 'OR' ? ' OR ' : ' AND ')})`);
      continue;
    }
    const col = ident(key);
    if (value === null) {
      parts.push(`${col} IS NULL`);
      continue;
    }
    if (value instanceof Date || typeof value !== 'object') {
      parts.push(`${col} = ${push(value)}`);
      continue;
    }
    const ops = value as Row;
    if (Array.isArray(ops.path)) {
      params.push(ops.path);
      const path = `$${params.length}::text[]`;
      parts.push(
        `${col} #> ${path} = ${push(JSON.stringify(ops.equals))}::jsonb`,
      );
      continue;
    }
    for (const [op, operand] of Object.entries(ops)) {
      if (op === 'in') parts.push(`${col} = ANY(${push(operand)})`);
      else if (op === 'equals') parts.push(`${col} = ${push(operand)}`);
      else if (op === 'not')
        parts.push(
          operand === null
            ? `${col} IS NOT NULL`
            : `${col} IS DISTINCT FROM ${push(operand)}`,
        );
      else if (op === 'startsWith')
        parts.push(`starts_with(${col}::text, ${push(operand)})`);
      else if (['gt', 'gte', 'lt', 'lte'].includes(op)) {
        const sign = { gt: '>', gte: '>=', lt: '<', lte: '<=' }[op];
        parts.push(`${col} ${sign} ${push(operand)}`);
      } else throw new Error(`unsupported where operator ${key}.${op}`);
    }
  }
  return parts.length ? parts.join(' AND ') : 'TRUE';
}

function setSql(data: Row, params: unknown[]) {
  return Object.entries(data)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => {
      params.push(param(v));
      return `${ident(k)} = $${params.length}`;
    })
    .join(', ');
}

function delegate(db: PgWorker, model: string) {
  const t = tableOf(model);
  type FindArgs = {
    where?: Row;
    select?: Row;
    orderBy?: Row;
    take?: number;
    skip?: number;
    cursor?: { id: string };
    distinct?: string[];
  };
  const find = async (args: FindArgs = {}) => {
    const params: unknown[] = [];
    const cols = args.select
      ? Object.keys(args.select).map(ident).join(', ')
      : '*';
    const where = { ...(args.where ?? {}) };
    let sql = `SELECT ${args.distinct ? 'DISTINCT ' : ''}${cols} FROM ${t} WHERE ${whereSql(where, params)}`;
    if (args.cursor) {
      params.push(args.cursor.id);
      sql += ` AND id >= $${params.length}`;
    }
    const order = Object.entries(
      args.orderBy ?? (args.distinct ? {} : { id: 'asc' }),
    );
    if (order.length)
      sql += ` ORDER BY ${order.map(([c, d]) => `${ident(c)} ${d === 'desc' ? 'DESC' : 'ASC'}`).join(', ')}`;
    if (args.take !== undefined) sql += ` LIMIT ${Number(args.take)}`;
    if (args.skip) sql += ` OFFSET ${Number(args.skip)}`;
    return db.query(sql, params);
  };
  return {
    findMany: find,
    findFirst: async (args: FindArgs = {}) =>
      (await find({ ...args, take: 1 }))[0] ?? null,
    findUnique: async (args: FindArgs = {}) =>
      (await find({ ...args, take: 1 }))[0] ?? null,
    count: async (args: { where?: Row } = {}) => {
      const params: unknown[] = [];
      const rows = await db.query(
        `SELECT count(*)::int AS n FROM ${t} WHERE ${whereSql(args.where ?? {}, params)}`,
        params,
      );
      return Number(rows[0].n);
    },
    updateMany: async (args: { where: Row; data: Row }) => {
      const params: unknown[] = [];
      const set = setSql(args.data, params);
      const { affected } = await db.run(
        'query',
        `UPDATE ${t} SET ${set} WHERE ${whereSql(args.where, params)}`,
        params,
      );
      return { count: affected };
    },
    update: async (args: { where: Row; data: Row }) => {
      const params: unknown[] = [];
      const set = setSql(args.data, params);
      const rows = await db.query(
        `UPDATE ${t} SET ${set} WHERE ${whereSql(args.where, params)} RETURNING *`,
        params,
      );
      return rows[0];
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
    create: async (args: { data: Row }) => {
      const keys = Object.keys(args.data).filter(
        (k) => args.data[k] !== undefined,
      );
      const rows = await db.query(
        `INSERT INTO ${t} (${keys.map(ident).join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
        keys.map((k) => param(args.data[k])),
      );
      return rows[0];
    },
  };
}

/** `$queryRaw`/`$executeRaw`: a Prisma.Sql or a tagged template, rendered by Prisma.sql. */
function raw(first: unknown, values: unknown[]): Prisma.Sql {
  return Array.isArray(first)
    ? Prisma.sql(first as readonly string[], ...values)
    : (first as Prisma.Sql);
}

function client(db: PgWorker) {
  const delegates = new Map<string, ReturnType<typeof delegate>>();
  const c: Row = {
    $queryRaw: async (first: unknown, ...values: unknown[]) => {
      const q = raw(first, values);
      return db.query(q.text, q.values.map(param));
    },
    $executeRaw: async (first: unknown, ...values: unknown[]) => {
      const q = raw(first, values);
      return (await db.run('query', q.text, q.values.map(param))).affected;
    },
    // One connection: the interactive transaction is BEGIN .. COMMIT on it.
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      await db.run('exec', 'BEGIN');
      try {
        const out = await fn(proxy);
        await db.run('exec', 'COMMIT');
        return out;
      } catch (error) {
        await db.run('exec', 'ROLLBACK');
        throw error;
      }
    },
  };
  const proxy: Row = new Proxy(c, {
    get(target, key: string) {
      if (key in target) return target[key];
      if (typeof key !== 'string' || !IDENT.test(key)) return undefined;
      if (!delegates.has(key)) delegates.set(key, delegate(db, key));
      return delegates.get(key);
    },
  });
  return proxy;
}

// ---------------------------------------------------------------------------

const HEX = 'a'.repeat(64);

describe('erasure of a learner with restricted clinical history: run twice, then exported (whole-chain database)', () => {
  const db = new PgWorker();
  const ids: Record<string, string> = {};
  let service: GdprErasureService;
  let exporter: GdprDataService;
  const actor = () => ({
    actorUserId: ids.admin,
    organizationScope: { tenantWide: true, organizationIds: [] },
  });

  async function fill(table: string, values: Row) {
    const [schema, name] = table.includes('.')
      ? table.split('.')
      : ['public', table];
    const cols = await db.query(
      `SELECT column_name, data_type FROM information_schema.columns
        WHERE table_schema = $1 AND table_name = $2 AND is_nullable = 'NO'
          AND column_default IS NULL AND is_generated = 'NEVER'`,
      [schema, name],
    );
    const row: Row = { ...values };
    for (const col of cols) {
      const key = col.column_name as string;
      if (key in row) continue;
      const type = col.data_type as string;
      row[key] =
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
      `INSERT INTO ${schema}.${ident(name)} (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})`,
      keys.map((k) => row[k]),
    );
  }

  const auditRows = () =>
    db.query(
      `SELECT id, event_type, description, metadata, created_at
         FROM public.security_audit_events
        WHERE tenant_id = $1 AND event_type = 'data_erasure_completed'
        ORDER BY created_at, id`,
      [ids.tenant],
    );

  const restrictedVisits = async () =>
    Number(
      (
        await db.query(
          `SELECT count(*)::int AS n FROM public.clinic_visits
            WHERE tenant_id = $1 AND restricted_at IS NOT NULL`,
          [ids.tenant],
        )
      )[0].n,
    );

  const erase = () =>
    service.requestDataErasure(
      ids.subject,
      'school decision',
      ids.tenant,
      actor(),
      ids.case,
    );

  beforeAll(async () => {
    const { files, failures } = await db.ready;
    expect(files).toBeGreaterThan(600);
    expect(failures).toEqual([]);
    for (const k of [
      'tenant',
      'school',
      'subject',
      'admin',
      'learner',
      'nurse',
    ])
      ids[k] = randomUUID();
    // Supabase substrate the whole-chain stub does not carry; the global
    // identity disable deletes the subject's provider sessions.
    await db.run(
      'exec',
      'CREATE TABLE IF NOT EXISTS auth.sessions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid)',
    );
    await db.run('exec', 'SET session_replication_role = replica');
    await fill('tenants', {
      id: ids.tenant,
      slug: `t-${ids.tenant}`,
      timezone: 'Africa/Nairobi',
    });
    await fill('organizations', {
      id: ids.school,
      tenant_id: ids.tenant,
      type: 'school',
    });
    for (const u of ['subject', 'admin'])
      await fill('auth.users', { id: ids[u], email: `${ids[u]}@example.test` });
    await fill('profiles', {
      id: ids.subject,
      tenant_id: ids.tenant,
      organization_id: ids.school,
      email: `${ids.subject}@example.test`,
      full_name: 'Learner Name',
    });
    await fill('user_roles', {
      user_id: ids.subject,
      tenant_id: ids.tenant,
      organization_id: ids.school,
      role: 'student',
    });
    await fill('students', {
      id: ids.learner,
      tenant_id: ids.tenant,
      organization_id: ids.school,
      profile_id: ids.subject,
      admission_number: `adm-${ids.learner}`,
    });
    const caseId = randomUUID();
    ids.case = caseId;
    await fill('rights_cases', {
      id: caseId,
      tenant_id: ids.tenant,
      organization_id: ids.school,
      case_type: 'ERASURE',
      status: 'FULFILLING',
      decision: 'GRANTED',
      requester_authority: 'SUBJECT',
      intake_channel: 'SCHOOL_OFFICE',
      dedupe_key: rightsCaseDedupeKey(ids.tenant, ids.subject, 'ERASURE'),
      subject_digest: HEX,
      subject_ref: ids.subject,
      version: 3,
    });
    await db.run('exec', 'SET session_replication_role = origin');
    const visit = async (label: string) => {
      const [row] = await db.query(
        `INSERT INTO public.clinic_visits (tenant_id, organization_id, student_id, complaint)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [ids.tenant, ids.school, ids.learner, label],
      );
      ids[label] = row.id as string;
    };
    await visit('guarded');
    await db.query(
      `INSERT INTO public.clinic_visit_intents (tenant_id, organization_id, visit_id, operation, actor_id, intent_id, effect_digest)
       VALUES ($1, $2, $3, 'create', $4, $5, $6)`,
      [ids.tenant, ids.school, ids.guarded, ids.nurse, randomUUID(), HEX],
    );
    await visit('unguarded');

    const moduleRef = await Test.createTestingModule({
      providers: [
        GdprErasureService,
        GdprDataService,
        { provide: PrismaService, useValue: client(db) },
        // No medical rows are seeded, so nothing is decrypted.
        {
          provide: MedicalRecordsEncryptionService,
          useValue: { decryptRecord: (row: Row) => row },
        },
      ],
    }).compile();
    service = moduleRef.get(GdprErasureService);
    exporter = moduleRef.get(GdprDataService);
  });

  afterAll(async () => db.close());

  it('run twice: the outcome and the completion audit row are the same both times, and the restricted count is not zero', async () => {
    const first = await erase();
    expect(first.message).toBe(
      'Data erasure completed with exceptions: some records were retained, ' +
        'and clinical history was kept under restriction, not deleted',
    );
    expect(first.restricted).toEqual([
      expect.objectContaining({ dataClass: 'clinical_history', records: 1 }),
    ]);
    expect(first.counts).toMatchObject({
      studentsAnonymized: 1,
      clinicVisitsErased: 1,
      clinicVisitsRestricted: 1,
    });
    const auditAfterFirst = await auditRows();
    expect(auditAfterFirst).toHaveLength(1);
    expect(auditAfterFirst[0].description).toContain(
      'Restricted (retained, not deleted): clinical_history 1 clinic visits',
    );
    expect(await restrictedVisits()).toBe(1);

    // The first erasure intentionally removes live tenant membership. A
    // replay must use the authorized case, never re-seed that membership.
    expect(
      await db.query('SELECT tenant_id FROM public.profiles WHERE id = $1', [
        ids.subject,
      ]),
    ).toEqual([{ tenant_id: null }]);
    expect(
      await db.query(
        'SELECT id FROM public.user_roles WHERE user_id = $1 AND tenant_id = $2',
        [ids.subject, ids.tenant],
      ),
    ).toEqual([]);
    const second = await erase();
    expect(second).toEqual(first);
    expect(second.restricted[0].records).toBe(1);
    expect(await auditRows()).toEqual(auditAfterFirst);
    expect(await restrictedVisits()).toBe(1);
  });

  it('the access export after the erasure carries a restriction receipt for the clinical history, and none of its content', async () => {
    const exported = await exporter.requestDataExport(
      ids.subject,
      'json',
      ids.tenant,
      actor(),
    );
    expect(exported.data.restricted).toEqual([
      {
        dataClass: 'clinical_history',
        records: 1,
        reason:
          'Clinical history is append-only by design and is not deleted. ' +
          'Deletion is deferred pending counsel (LB-08). Until then it is kept ' +
          'under restriction: withheld from every ordinary read, list, export, ' +
          'report and search.',
      },
    ]);
    const body = JSON.stringify(exported);
    expect(exported.data).toMatchObject({
      profile: null,
      enrollments: [],
      grades: [],
      attendance: [],
      medicalRecords: [],
      notifications: [],
      consents: [],
      parentalConsents: [],
    });
    expect(body).not.toContain(ids.guarded);
    expect(body).not.toContain('"complaint"');
    const [audit] = await db.query(
      `SELECT description FROM public.security_audit_events
        WHERE tenant_id = $1 AND event_type = 'data_export_completed'`,
      [ids.tenant],
    );
    expect(audit.description).toContain('restricted clinical_history(1)');
  });

  it('a recorded outcome grants no replay or export across tenant, subject or school boundaries', async () => {
    // Another school of the same tenant must not learn that the case or the subject exists:
    // its refusal is the same 404 and message a caller gets for a subject that never existed.
    const before = await auditRows();
    const schoolActor = {
      actorUserId: ids.admin,
      organizationScope: { tenantWide: false, organizationIds: [randomUUID()] },
    };
    await expect(
      service.requestDataErasure(
        ids.subject,
        null,
        ids.tenant,
        schoolActor,
        ids.case,
      ),
    ).rejects.toMatchObject({
      status: 404,
      message: 'User not found in this tenant',
    });
    await expect(
      service.requestDataErasure(
        ids.admin,
        null,
        ids.tenant,
        actor(),
        ids.case,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      exporter.requestDataExport(ids.subject, 'json', ids.tenant, schoolActor),
    ).rejects.toMatchObject({
      status: 404,
      message: 'User not found in this tenant',
    });
    await expect(
      exporter.requestDataExport(ids.admin, 'json', ids.tenant, {
        actorUserId: ids.subject,
        organizationScope: { tenantWide: true, organizationIds: [] },
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      exporter.requestDataExport(ids.subject, 'json', randomUUID(), actor()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(await auditRows()).toEqual(before);
  });
});
