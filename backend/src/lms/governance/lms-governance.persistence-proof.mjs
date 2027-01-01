// Host-only PGlite proof. ORM transport is a SQL-backed test double; business
// service, store, audit writer, constraints and committed migrations are real.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.argv[2];
assert.ok(root, 'repository root argument required');
const { replayChain } = await import(
  pathToFileURL(resolve(root, 'scripts/lib/pglite-whole-chain-replay.mjs')).href
);
const { db, files, failures } = await replayChain(
  resolve(root, 'supabase/migrations'),
);
assert.deepEqual(failures, []);
console.log(
  `PGLITE_CHAIN_PASS migrations=${files.length} failures=${failures.length}`,
);
const require = createRequire(import.meta.url);
require('ts-node').register({
  transpileOnly: true,
  project: resolve(root, 'backend/tsconfig.json'),
});
const { Test } = require('@nestjs/testing');
const { PrismaService } = require('../../prisma/prisma.service.ts');
const { LmsGovernanceStore } = require('./lms-governance-store.service.ts');
const { LmsGovernanceService } = require('./lms-governance.service.ts');
const { governanceOperation } = require('./lms-governance.contract.ts');

const tenant = '10000000-0000-4000-8000-000000000001';
const school = '20000000-0000-4000-8000-000000000001';
const person = '30000000-0000-4000-8000-000000000001';
const subject = '40000000-0000-4000-8000-000000000001';
const actor = {
  tenantId: tenant,
  schoolId: school,
  personId: person,
  scope: { tenantWide: false, organizationIds: [school] },
};
const now = new Date('2026-12-22T12:00:00Z');
const entryTables = [
  'lms_governance_capability_entries',
  'lms_governance_resource_entries',
  'lms_governance_transfer_limit_entries',
];
const allowedTables = new Set([
  'lms_governance_versions',
  'audit_logs',
  'audit_facts',
  ...entryTables,
]);
const quote = (name) => {
  assert.match(name, /^[a-z_]+$/);
  return `"${name}"`;
};
const encode = (value) =>
  typeof value === 'bigint'
    ? value.toString()
    : value instanceof Date
      ? value.toISOString()
      : value !== null && typeof value === 'object'
        ? JSON.stringify(value)
        : value;
function delegate(sql, table) {
  assert.ok(allowedTables.has(table));
  return {
    async createMany({ data }) {
      for (const row of data) await this.create({ data: row });
      return { count: data.length };
    },
    async findMany({ where, take }) {
      const { version_id: versions, ...scope } = where;
      const fields = Object.keys(scope);
      const predicates = fields.map((field, i) => `${quote(field)}=$${i + 1}`);
      predicates.push(`version_id = ANY($${fields.length + 1})`);
      const result = await sql.query(
        `SELECT * FROM public.${quote(table)} WHERE ${predicates.join(' AND ')} ORDER BY position LIMIT ${Number(take)}`,
        [...fields.map((field) => encode(scope[field])), versions.in],
      );
      return result.rows;
    },
    async findFirst({ where, orderBy, select }) {
      const fields = Object.keys(where);
      const selected = select ? Object.keys(select).map(quote).join(',') : '*';
      const order = orderBy
        ? ` ORDER BY ${quote(Object.keys(orderBy)[0])} DESC`
        : '';
      const result = await sql.query(
        `SELECT ${selected} FROM public.${quote(table)} WHERE ${fields.map((field, i) => `${quote(field)}=$${i + 1}`).join(' AND ')}${order} LIMIT 1`,
        fields.map((field) => encode(where[field])),
      );
      const row = result.rows[0] ?? null;
      if (table === 'audit_facts' && row?.sequence !== undefined)
        row.sequence = BigInt(row.sequence);
      return row;
    },
    async create({ data }) {
      const fields = Object.keys(data);
      const result = await sql.query(
        `INSERT INTO public.${quote(table)} (${fields.map(quote).join(',')}) VALUES (${fields.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`,
        fields.map((field) => encode(data[field])),
      );
      return result.rows[0];
    },
  };
}
let failAudit = false;
function transport(sql) {
  const audit = delegate(sql, 'audit_facts');
  return {
    lms_governance_versions: delegate(sql, 'lms_governance_versions'),
    ...Object.fromEntries(
      entryTables.map((table) => [table, delegate(sql, table)]),
    ),
    audit_logs: delegate(sql, 'audit_logs'),
    audit_facts: {
      ...audit,
      async create(args) {
        if (failAudit) throw new Error('synthetic audit outage');
        return audit.create(args);
      },
    },
    $executeRaw: async (parts, ...values) => {
      const text = parts.reduce(
        (out, part, i) => out + part + (i < values.length ? `$${i + 1}` : ''),
        '',
      );
      const result = await sql.query(text, values.map(encode));
      return result.affectedRows ?? 0;
    },
  };
}
try {
  await db.query(
    "INSERT INTO public.tenants(id, name, type, slug, country_code, timezone) VALUES ($1, 'Governance proof', 'school', 'lms-governance-proof', 'KE', 'Africa/Nairobi')",
    [tenant],
  );
  await db.transaction(async (sql) => {
    await sql.query(
      "INSERT INTO public.organizations(id, tenant_id, name, type) VALUES ($1, $2, 'Proof school', 'school')",
      [school, tenant],
    );
    await sql.query(
      "INSERT INTO public.schools(tenant_id, organization_id, name) VALUES ($1, $2, 'Proof school')",
      [tenant, school],
    );
  });
  await db.query(
    "INSERT INTO public.users(id, email, first_name, last_name) VALUES ($1, $2, 'Test', 'Approver')",
    [person, 'approver@example.test'],
  );
  const orm = {
    ...transport(db),
    $transaction: (work) => db.transaction((sql) => work(transport(sql))),
  };
  const module = await Test.createTestingModule({
    providers: [LmsGovernanceStore, { provide: PrismaService, useValue: orm }],
  }).compile();
  const store = module.get(LmsGovernanceStore);
  const profile = {
    version: 'profile-1',
    artifactRef: 'artifact-1',
    operationIds: new Set(['materials.read']),
  };
  const sources = new Map();
  const service = new LmsGovernanceService(
    store,
    { current: async () => profile },
    {
      load: async (t, s, ref) =>
        t === tenant && s === school ? (sources.get(ref) ?? null) : null,
      isCurrent: async (t, s, ref) =>
        t === tenant && s === school && sources.has(ref),
    },
    { isNamedApprover: async () => true },
    { maxBytesFor: async () => 2048 },
  );
  const entries = {
    lms_capability_profile: {
      capability: 'materials',
      outcome_id: 'outcome-1',
      operation_id: 'materials.read',
      guardian_reads_enabled: false,
    },
    lms_external_resource_registry: {
      host: 'learning.example',
      path_prefix: '/',
      allow_subdomains: false,
      redirect_policy: 'none',
      tracking_params_allowed: false,
      age_safety_status: 'approved',
      accessibility_status: 'approved',
      link_status: 'available',
      link_checked_at: '2026-12-22T10:00:00.000Z',
      alternative_url: null,
    },
    lms_transfer_limits: {
      category: 'approved-document',
      limit_bytes: 2048,
      resumable_approved: false,
      evidence_ref: 'measurement-1',
    },
  };
  for (const [family, entry] of Object.entries(entries)) {
    profile.operationIds.add(governanceOperation(family, 'publish'));
    profile.operationIds.add(governanceOperation(family, 'read'));
    const sourceRef = `source-${family}`;
    const source = {
      tenantId: tenant,
      schoolId: school,
      family,
      profileVersion: profile.version,
      artifactRef: profile.artifactRef,
      subjectId: subject,
      effectiveFrom: new Date('2026-12-22T11:00:00Z'),
      effectiveTo: new Date('2026-12-23T11:00:00Z'),
      provenance: 'retained-review-1',
      state: 'published',
      values: { entries: [entry] },
    };
    sources.set(sourceRef, source);
    const command = {
      family,
      intentId: `intent-${family}`,
      sourceRef,
      baseVersion: 0,
      reason: 'Approved institutional policy',
    };
    const row = await service.publish(actor, command, now);
    const read = await service.current(actor, family, now);
    assert.equal(read.id, row.id);
    assert.deepEqual(read.values, source.values);
    assert.equal((await service.publish(actor, command, now)).id, row.id);
    await assert.rejects(
      service.publish(actor, { ...command, intentId: `stale-${family}` }, now),
      /Conflict/,
    );
    const audit = await db.query(
      'SELECT count(*)::int AS n FROM audit_logs WHERE tenant_id=$1 AND resource_id=$2',
      [tenant, row.id],
    );
    assert.equal(audit.rows[0].n, 1);
    console.log(
      `PERSISTENCE_PASS family=${family} create=1 readback=1 replay=1 stale_refused=1 audit=1`,
    );
    failAudit = true;
    await assert.rejects(
      service.publish(
        actor,
        { ...command, intentId: `audit-failure-${family}`, baseVersion: 1 },
        now,
      ),
    );
    failAudit = false;
    const after = await store.current(actor, family);
    assert.equal(after.version_no, 1);
    console.log(
      `ATOMIC_AUDIT_PASS family=${family} failed_append_rolled_back=1`,
    );
    sources.set(`${sourceRef}-withdrawn`, {
      ...source,
      state: 'withdrawn',
      values: {},
    });
    await service.publish(
      actor,
      {
        ...command,
        sourceRef: `${sourceRef}-withdrawn`,
        intentId: `withdraw-${family}`,
        baseVersion: 1,
      },
      now,
    );
    await assert.rejects(service.current(actor, family, now), /Conflict/);
    const history = await db.query(
      'SELECT version_no,state FROM lms_governance_versions WHERE tenant_id=$1 AND organization_id=$2 AND family=$3 ORDER BY version_no',
      [tenant, school, family],
    );
    assert.deepEqual(history.rows, [
      { version_no: 1, state: 'published' },
      { version_no: 2, state: 'withdrawn' },
    ]);
    console.log(
      `WITHDRAWAL_PASS family=${family} retained_versions=2 new_reads_refused=1`,
    );
  }
  for (const statement of [
    "UPDATE public.lms_governance_versions SET reason='changed'",
    'DELETE FROM public.lms_governance_versions',
    'TRUNCATE public.lms_governance_versions CASCADE',
  ]) {
    await assert.rejects(
      db.exec(statement),
      /LMS_GOVERNANCE_HISTORY_IMMUTABLE/,
    );
  }
  await db.exec('SET ROLE authenticated');
  await assert.rejects(
    db.query('SELECT * FROM public.lms_governance_versions'),
    /permission denied/,
  );
  await db.exec('RESET ROLE');
  console.log(
    'HISTORY_RLS_PASS update=refused delete=refused truncate=refused authenticated_read=refused',
  );
  await module.close();
} finally {
  await db.close();
}
