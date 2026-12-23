import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import {
  build,
  correctionId,
  ctx,
  factories,
  families,
  geography,
  Harness,
  metricId,
  now,
  receiptId,
  release,
  reviewer,
  subjects,
} from './evidence-fixtures.spec';
import { AlumniWirePrerequisitesService } from '../alumni-wire-prerequisites.service';
import { wirePrerequisiteInForce } from './wire-prerequisite-steps';
import { prismaClientDouble } from '../../common/testing/prisma-double.spec-helper';

jest.setTimeout(300_000);

type Row = Record<string, unknown>;
class WholeChain {
  private readonly child = spawn(process.execPath, [
    resolve(
      __dirname,
      '../../../../supabase/migrations/tests/fixtures/pglite-whole-chain-query-worker.mjs',
    ),
  ]);
  private counter = 0;
  private pending = new Map<
    number,
    { resolve: (rows: Row[]) => void; reject: (error: Error) => void }
  >();
  private readyResolve: (value: {
    files: number;
    failures: unknown[];
  }) => void = () => {};
  private readyReject: (error: Error) => void = () => {};
  readonly ready = new Promise<{ files: number; failures: unknown[] }>(
    (ok, fail) => {
      this.readyResolve = ok;
      this.readyReject = fail;
    },
  );
  constructor() {
    createInterface({ input: this.child.stdout }).on('line', (line) => {
      const message = JSON.parse(line);
      if (message.ready) return this.readyResolve(message);
      const waiter = this.pending.get(message.id);
      this.pending.delete(message.id);
      if (message.error) waiter?.reject(new Error(message.error));
      else waiter?.resolve(message.rows);
    });
    this.child.on('error', (error) => this.readyReject(error));
    this.child.on('exit', (exit) => {
      if (exit !== 0) this.readyReject(new Error(`worker exited ${exit}`));
      for (const waiter of this.pending.values())
        waiter.reject(new Error(`worker exited ${exit}`));
    });
    this.child.stderr.on('data', (chunk: Buffer) =>
      process.stderr.write(chunk),
    );
  }
  run(sql: string, params: unknown[] = []): Promise<Row[]> {
    const id = ++this.counter;
    return new Promise((ok, fail) => {
      this.pending.set(id, { resolve: ok, reject: fail });
      this.child.stdin.write(
        JSON.stringify({ id, kind: 'query', sql, params }) + '\n',
      );
    });
  }
  async insert(table: string, data: Row): Promise<Row> {
    const entries = Object.entries(data);
    identifiers([table, ...entries.map(([k]) => k)]);
    const [row] = await this.run(
      `INSERT INTO public.${table} (${entries.map(([k]) => k).join(',')}) VALUES (${entries.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`,
      entries.map(([, v]) =>
        v instanceof Date
          ? v.toISOString()
          : v !== null && typeof v === 'object' && !Array.isArray(v)
            ? JSON.stringify(v)
            : v,
      ),
    );
    return typed(row);
  }
  /** The delegate's equality filter and single-column descending order. */
  async findFirst(
    table: string,
    { where, orderBy }: { where: Row; orderBy?: Row },
  ): Promise<Row | null> {
    const keys = Object.keys(where);
    const [order] = Object.keys(orderBy ?? {});
    identifiers([table, ...keys, ...(order ? [order] : [])]);
    const alias =
      table === 'alumni_metric_definitions'
        ? ', effective_window AS window'
        : '';
    const [row] = await this.run(
      `SELECT *${alias} FROM public.${table} WHERE ${keys.map((k, i) => `${k}=$${i + 1}`).join(' AND ')}${order ? ` ORDER BY ${order} ${orderBy?.[order] === 'asc' ? 'ASC' : 'DESC'}` : ''} LIMIT 1`,
      Object.values(where),
    );
    return row ? typed(row) : null;
  }
  close(): Promise<void> {
    return new Promise((ok) => {
      this.child.once('exit', () => ok());
      this.child.stdin.end();
    });
  }
}

function identifiers(names: string[]): void {
  if (names.some((name) => !/^[a-z0-9_]+$/.test(name)))
    throw new Error('invalid SQL identifier');
}

/** The client returns Date for timestamps; the wire returns text. */
function typed(row: Row): Row {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key,
      typeof value === 'string' && /(_at|^as_of|^valid_until)$/.test(key)
        ? new Date(value)
        : value,
    ]),
  );
}

it('J180 FR-018 wire prerequisite drafts, publications and guards hold on the committed migration chain', async () => {
  const db = new WholeChain();
  try {
    expect((await db.ready).failures).toEqual([]);
    await seedSchool(db);
    const h = await build();
    for (const name of [
      'alumni_wire_prerequisites',
      'alumni_evidence_submissions',
      'alumni_evidence_publications',
      'audit_logs',
    ] as const) {
      h.tx[name].findFirst.mockImplementation((query) =>
        db.findFirst(name, query),
      );
      h.tx[name].create.mockImplementation(async ({ data }) => {
        const row = await db.insert(name, data);
        return { ...row, id: String(row.id) };
      });
    }
    transact(h, db);
    const service = new AlumniWirePrerequisitesService(
      prismaClientDouble(h.prisma),
      h.approvers,
      h.admission,
    );
    const draft = {
      intent_id: receiptId,
      country_code: 'GB',
      currency: 'GBP',
      account_ownership_ref: 'ACC-1',
      compliance_ref: 'compliance-case',
      fees_fx_ref: 'fees-schedule',
      callback_reconciliation_ref: 'callback-contract',
      refund_recovery_ref: 'refund-runbook',
      verified_at: '2026-01-05T00:00:00.000Z',
      valid_until: '2099-01-01T00:00:00.000Z',
      policy_version_ref: 'wire-policy-version',
      reason: 'first account',
    };
    const read = () =>
      wirePrerequisiteInForce(prismaClientDouble(h.prisma), ctx, 'GB', 'GBP');
    await service.draft(ctx, draft);
    await expect(service.draft(ctx, draft)).resolves.toMatchObject({
      replayed: true,
    });
    await expect(read()).resolves.toBeNull();
    await expect(service.publish(reviewer, receiptId)).resolves.toMatchObject({
      version: 1,
    });
    await service.draft(ctx, {
      ...draft,
      intent_id: correctionId,
      account_ownership_ref: 'ACC-2',
      supersedes_id: receiptId,
    });
    await expect(
      service.publish(reviewer, correctionId),
    ).resolves.toMatchObject({ version: 2 });
    await expect(read()).resolves.toMatchObject({
      account_ownership_ref: 'ACC-2',
      valid_until: new Date(draft.valid_until),
    });

    for (const table of [
      'alumni_wire_prerequisites',
      'alumni_evidence_submissions',
      'alumni_evidence_publications',
    ]) {
      for (const sql of [
        `UPDATE public.${table} SET tenant_id=tenant_id`,
        `DELETE FROM public.${table}`,
        `TRUNCATE public.${table} CASCADE`,
      ])
        await expect(db.run(sql)).rejects.toThrow(/append_only/);
      expect(
        await db.run(
          `SELECT c.relrowsecurity AS rls, has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE') AS anon, has_table_privilege('authenticated', c.oid, 'SELECT,INSERT,UPDATE,DELETE') AS authenticated FROM pg_class c WHERE c.oid=$1::regclass`,
          [`public.${table}`],
        ),
      ).toEqual([{ rls: true, anon: false, authenticated: false }]);
    }
    // Only this family carries entered values, and it cannot be without them.
    for (const [family, payload] of [
      ['WIRE_PREREQUISITE', null],
      ['JOURNEY', '{}'],
    ])
      await expect(
        db.run(
          `INSERT INTO public.alumni_evidence_submissions (id, tenant_id, organization_id, family, subject_key, receipt_digest, policy_version_ref, snapshot_at, expires_at, reason, submitted_by, payload) VALUES (gen_random_uuid(), $1, $2, $3, 'k', 'd', 'p', now(), now(), 'r', $4, $5)`,
          [ctx.tenantId, ctx.organizationId, family, ctx.actorId, payload],
        ),
      ).rejects.toThrow(/alumni_evidence_submissions_payload_check/);
    process.stdout.write(
      'WIRE_PREREQUISITE_PERSISTENCE_OK versions=2 append_only=enforced rls=enabled client_privileges=none\n',
    );
  } finally {
    await db.close();
  }
});

/** One synthetic tenant, school and two people. */
async function seedSchool(db: WholeChain): Promise<void> {
  await db.insert('tenants', {
    id: ctx.tenantId,
    name: 'Synthetic institution',
    type: 'school',
    slug: 'alumni-evidence-test',
    country_code: 'KE',
  });
  await db.run('BEGIN');
  await db.insert('organizations', {
    id: ctx.organizationId,
    tenant_id: ctx.tenantId,
    name: 'Synthetic school',
    type: 'school',
  });
  await db.insert('schools', {
    id: ctx.organizationId,
    tenant_id: ctx.tenantId,
    organization_id: ctx.organizationId,
    name: 'Synthetic school',
  });
  await db.run('COMMIT');
  for (const [index, person] of [ctx, reviewer].entries())
    await db.insert('users', {
      id: person.actorId,
      tenant_id: ctx.tenantId,
      email: `evidence${index}@example.invalid`,
      first_name: 'Test',
      last_name: 'Actor',
    });
}

function transact(h: Harness, db: WholeChain): void {
  h.prisma.$transaction.mockImplementation(async (fn) => {
    await db.run('BEGIN ISOLATION LEVEL SERIALIZABLE');
    try {
      const result = await fn(h.tx);
      await db.run('COMMIT');
      return result;
    } catch (error) {
      await db.run('ROLLBACK');
      throw error;
    }
  });
}

it('J177/J178/J179 lifecycle persists, versions and refuses on the committed migration chain', async () => {
  const db = new WholeChain();
  try {
    const replay = await db.ready;
    expect(replay.failures).toEqual([]);
    expect(replay.files).toBeGreaterThan(0);
    process.stdout.write(
      `WHOLE_CHAIN_REPLAY_OK files=${replay.files} failures=${replay.failures.length}\n`,
    );
    await seedSchool(db);
    const h = await build();
    const def = h.definition;
    await db.insert('alumni_metric_definitions', {
      id: metricId,
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
      name: 'Approved source count',
      event_inventory_ref: def.event_inventory_ref,
      purpose: def.purpose,
      legal_basis_ref: def.legal_basis_ref,
      population: def.population,
      denominator_rule: def.denominator_rule,
      nonresponse_rule: def.nonresponse_rule,
      effective_window: def.window,
      retention: def.retention,
      min_cohort: def.min_cohort,
      access_rule: def.access_rule,
      correction_route: def.correction_route,
      kill_switch_owner_ref: def.kill_switch_owner_ref,
      state: 'ACTIVE',
      intent_id: metricId,
      request_digest: 'a'.repeat(64),
      created_by: ctx.actorId,
    });
    for (const name of [
      'alumni_metric_definitions',
      'alumni_metric_values',
      'alumni_journey_evidence',
      'alumni_evidence_submissions',
      'alumni_evidence_publications',
      'audit_logs',
    ] as const) {
      h.tx[name].findFirst.mockImplementation((query) =>
        db.findFirst(name, query),
      );
      h.tx[name].create.mockImplementation(async ({ data }) => {
        const row = await db.insert(name, data);
        return { ...row, id: String(row.id) };
      });
    }
    h.tx.alumni_geography_projection.createMany.mockImplementation(
      async ({ data }) => {
        for (const row of data)
          await db.insert('alumni_geography_projection', row);
        return { count: data.length };
      },
    );
    transact(h, db);

    for (const [index, family] of families.entries()) {
      const receipt = factories[family]();
      receipt.id = `00000000-0000-4000-8000-00000000001${index}`;
      await expect(release(h, receipt)).resolves.toMatchObject({
        version: 1,
        state: 'AVAILABLE',
      });
      await expect(
        h.service.publish(reviewer, family, receipt.id),
      ).resolves.toMatchObject({ replayed: true, version: 1 });
      const correction = {
        ...factories[family](),
        id: `00000000-0000-4000-8000-00000000002${index}`,
        snapshotAt: now,
        supersedesRef: receipt.id,
      };
      await expect(release(h, correction)).resolves.toMatchObject({
        version: 2,
      });
      await expect(
        h.service.readInForce(ctx, family, subjects[family]),
      ).resolves.toMatchObject({ version: 2, as_of: now, state: 'AVAILABLE' });
      await expect(
        h.service.readInForce(
          { ...ctx, organizationId: correctionId },
          family,
          subjects[family],
        ),
      ).rejects.toMatchObject({
        response: { code: 'ALUMNI.EVIDENCE.NOT_IN_FORCE' },
      });
    }
    expect(
      await db.run(
        'SELECT numerator::text, denominator::text, nonresponse_count FROM public.alumni_metric_values ORDER BY as_of LIMIT 1',
      ),
    ).toEqual([
      { numerator: '12.0000', denominator: '36.0000', nonresponse_count: 12 },
    ]);
    expect(
      await db.run(
        "SELECT action, count(*)::int AS n FROM public.audit_logs WHERE tenant_id=$1 AND school_id=$2 AND action LIKE 'alumni.evidence.%' GROUP BY action ORDER BY action",
        [ctx.tenantId, ctx.organizationId],
      ),
    ).toEqual([
      { action: 'alumni.evidence.published', n: 6 },
      { action: 'alumni.evidence.submitted', n: 6 },
    ]);

    // The history is append-only and the database refuses self-publication.
    for (const table of [
      'alumni_evidence_submissions',
      'alumni_evidence_publications',
    ]) {
      for (const sql of [
        `UPDATE public.${table} SET policy_version_ref='rewritten'`,
        `DELETE FROM public.${table}`,
        `TRUNCATE public.${table} CASCADE`,
      ])
        await expect(db.run(sql)).rejects.toThrow(/append_only/);
    }
    await expect(
      db.run(
        "INSERT INTO public.alumni_evidence_publications (tenant_id, organization_id, submission_id, family, subject_key, version, state, policy_version_ref, snapshot_at, expires_at, submitted_by, published_by) SELECT tenant_id, organization_id, id, family, 'other', 1, 'WITHHELD', policy_version_ref, snapshot_at, expires_at, submitted_by, submitted_by FROM public.alumni_evidence_submissions LIMIT 1",
      ),
    ).rejects.toThrow(/alumni_evidence_publications_not_self/);

    // A failed audit rolls the publication and its projection back.
    const filtered = { ...geography(), id: receiptId, filterKey: 'approved' };
    h.reader.loadVerified.mockResolvedValue(filtered);
    await h.service.submit(ctx, 'GEOGRAPHY', receiptId);
    h.tx.audit_logs.create.mockRejectedValueOnce(
      new Error('synthetic audit failure'),
    );
    await expect(
      h.service.publish(reviewer, 'GEOGRAPHY', receiptId),
    ).rejects.toThrow('synthetic audit failure');
    expect(
      await db.run(
        "SELECT (SELECT count(*)::int FROM public.alumni_evidence_publications WHERE submission_id=$1) AS versions, (SELECT count(*)::int FROM public.alumni_geography_projection WHERE filter_key='approved') AS cells",
        [receiptId],
      ),
    ).toEqual([{ versions: 0, cells: 0 }]);
    process.stdout.write(
      'PRODUCT_PERSISTENCE_OK families=3 versions=2 audits=12 append_only=enforced self_publication=refused audit_failure=rolled_back\n',
    );
  } finally {
    await db.close();
  }
});
