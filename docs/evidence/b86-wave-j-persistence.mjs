// Wave j proof on a REAL PostgreSQL: the whole migration chain, the real services
// over a real Prisma client on separate connections, the database guards and the
// owed contention cases. Its OWN throwaway cluster, Unix socket only (no TCP
// listener, no ambient database URL, no Docker, no hosted database).
//
//   TS_NODE_PROJECT=backend/tsconfig.json node docs/evidence/b86-wave-j-persistence.mjs
//   ... --mutate=authorship   (drops the authorship guards: the proof must fail)
//   ... --mutate=family       (drops the naming-family predicate: must fail)
//   ... --mutate=school       (drops the author record's school predicate: must fail)
//   ... --mutate=content      (drops the recorded-values predicate: must fail)
//   ... --mutate=purpose-order (puts the list-order guard back: must fail)
//
// Needs initdb and pg_ctl (PG_BIN, default /usr/lib/postgresql/16/bin). As root
// they run as the `postgres` user, which initdb requires.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { chmodSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const require = createRequire(resolve('backend/package.json'));
require('ts-node/register/transpile-only');
require('reflect-metadata');
const pg = require('pg');
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const load = (path) => require(resolve('backend/src', path));
require('@nestjs/common').Logger.overrideLogger(false);
const { AuditService } = load('audit/audit.service.ts');
const { ApproverGrantsService } = load('approver-grants/approver-grants.service.ts');
const { NamedApproverService } = load('approver-grants/named-approver.service.ts');
const { AdmissionsPolicyPublicationService } = load('admissions/admissions-policy-publication.service.ts');
const { AdmissionsPublicationAuthorshipService } = load('admissions/admissions-publication-authorship.service.ts');
const { AdmissionsCapacityService } = load('admissions/admissions-capacity.service.ts');

const mutation = process.argv.find((a) => a.startsWith('--mutate='))?.split('=')[1];
const bin = process.env.PG_BIN ?? '/usr/lib/postgresql/16/bin';
const asRoot = process.getuid?.() === 0;
const run = (name, args) =>
  asRoot
    ? execFileSync('runuser', ['-u', 'postgres', '--', join(bin, name), ...args], { stdio: 'ignore' })
    : execFileSync(join(bin, name), args, { stdio: 'ignore' });

const dir = mkdtempSync(join(tmpdir(), 'bp-wave-j-'));
chmodSync(dir, 0o777);
const data = join(dir, 'data');
const clients = [];
let started = false;
let prisma;
let pool;

const T = randomUUID();
const S = randomUUID();
const SIBLING = randomUUID();
const ADMIN = randomUUID();
const APPROVER = randomUUID();
const AUTHOR = randomUUID();
const PROGRAMME = randomUUID();
const PERIOD = randomUUID();
const KINDS = ['EVIDENCE_CRITERIA', 'OFFER_TERMS', 'EXPIRY', 'CAPACITY'];
const FAMILY = {
  EVIDENCE_CRITERIA: 'admissions.evidence_criteria',
  OFFER_TERMS: 'admissions.offer_terms',
  EXPIRY: 'admissions.expiry',
  CAPACITY: 'admissions.capacity',
};
const TABLE = {
  EVIDENCE_CRITERIA: 'admission_policy_versions',
  OFFER_TERMS: 'admission_policy_versions',
  EXPIRY: 'admission_expiry_policy_versions',
  CAPACITY: 'admission_capacity_versions',
};
const VALUES = {
  EVIDENCE_CRITERIA: { deadline_policy_ref: 'deadline-1', allowed_evidence_purposes: ['eligibility', 'identity'] },
  OFFER_TERMS: { deadline_policy_ref: 'deadline-1', terms_version: 'terms-1' },
  EXPIRY: { deadline_policy_ref: 'deadline-1' },
  CAPACITY: { programme_id: PROGRAMME, period_id: PERIOD, capacity: 3 },
};
const sessionOf = (sub) => `session-${sub}`;
const request = (sub) => ({ user: { tenant_id: T, sub, sessionId: sessionOf(sub) } });

try {
  run('initdb', ['-D', data, '-A', 'trust', '-U', 'postgres', '--no-locale', '-E', 'UTF8']);
  run('pg_ctl', ['-D', data, '-l', join(dir, 'postgres.log'), '-o', `-k ${dir} -h '' -p 5432`, '-w', 'start']);
  started = true;
  const settings = { host: dir, user: 'postgres', database: 'postgres' };
  const connect = async (application_name) => {
    const client = new pg.Client({ ...settings, application_name });
    client.on('notice', () => {});
    await client.connect();
    clients.push(client);
    return client;
  };
  const admin = await connect('bp-wave-j-admin');
  const { files, failures } = await replayChain(resolve('supabase/migrations'), {
    database: { exec: (sql) => admin.query(sql) },
  });
  assert.deepEqual(failures, [], 'every migration must apply on real PostgreSQL');
  console.log(`PASS replay: ${files.length} migrations, 0 failures (real PostgreSQL)`);

  if (mutation === 'authorship') {
    for (const [kind, table] of [['policy', 'admission_policy_versions'], ['expiry', 'admission_expiry_policy_versions'], ['capacity', 'admission_capacity_versions']])
      await admin.query(`DROP TRIGGER admission_${kind}_value_authorship ON public.${table}`);
    console.log('MUTATION active: authorship guards dropped');
  }
  if (mutation === 'family') {
    const sql = readFileSync('supabase/migrations/20261222104000_admission_policy_publication.sql', 'utf8');
    const start = sql.indexOf('CREATE FUNCTION public.admission_publication_insert_guard()');
    const body = sql.slice(start, sql.indexOf('END $$;', start) + 'END $$;'.length);
    const predicate = 'AND g.operations = ARRAY[operation] ';
    assert(body.includes(predicate));
    await admin.query(body.replace('CREATE FUNCTION', 'CREATE OR REPLACE FUNCTION').replace(predicate, ''));
    console.log('MUTATION active: naming-family predicate dropped');
  }
  const guardSql = (file) => {
    const sql = readFileSync(`supabase/migrations/${file}`, 'utf8');
    const start = sql.search(/CREATE (OR REPLACE )?FUNCTION public\.admission_publication_authorship_guard\(\)/);
    return sql.slice(start, sql.indexOf('END $$;', start) + 'END $$;'.length)
      .replace(/^CREATE (OR REPLACE )?FUNCTION/, 'CREATE OR REPLACE FUNCTION');
  };
  const weakenGuard = async (predicate, replacement) => {
    const body = guardSql('20261223060301_admission_publication_authorship_purpose_set.sql');
    assert(body.search(predicate) >= 0, 'the predicate to drop must exist');
    await admin.query(body.replaceAll(predicate, replacement));
    console.log(`MUTATION active: ${mutation}`);
  };
  if (mutation === 'school') await weakenGuard('AND a.organization_id = NEW.organization_id', '');
  if (mutation === 'content')
    await weakenGuard(/AND a\.(deadline_policy_ref|terms_version|allowed_evidence_purposes|programme_id|period_id|capacity) (IS NOT DISTINCT FROM|@>|<@) published_\w+/g, '');
  if (mutation === 'purpose-order') {
    await admin.query(guardSql('20261223060300_admission_publication_authorship.sql'));
    console.log('MUTATION active: list-order guard restored');
  }

  // Synthetic school: one administrator, two members.
  await admin.query(`INSERT INTO public.tenants (id,name,type,slug,country_code) VALUES ($1,'Wave j proof','school',$2,'KE')`, [T, `wave-j-${T.slice(0, 8)}`]);
  for (const school of [S, SIBLING]) {
    // One statement: the organization and school pair guard checks at its end.
    await admin.query(
      `WITH org AS (INSERT INTO public.organizations (id,tenant_id,name,type) VALUES ($1,$2,$3,'school') RETURNING id)
       INSERT INTO public.schools (tenant_id,organization_id,name) SELECT $2,id,$3 FROM org`,
      [school, T, `School ${school.slice(0, 4)}`],
    );
  }
  for (const [id, label] of [[ADMIN, 'admin'], [APPROVER, 'approver'], [AUTHOR, 'author']]) {
    await admin.query(`INSERT INTO auth.users (id,email) VALUES ($1,$2)`, [id, `${label}@example.test`]);
    await admin.query(
      `INSERT INTO public.users (id,tenant_id,email,first_name,last_name) VALUES ($1,$2,$3,$4,'Proof') ON CONFLICT (id) DO NOTHING`,
      [id, T, `${label}@example.test`, label],
    );
    await admin.query(
      `INSERT INTO public.profiles (id,tenant_id,email,full_name,status) VALUES ($1,$2,$3,$4,'active')
       ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id, status = 'active'`,
      [id, T, `${label}@example.test`, label],
    );
    await admin.query(`INSERT INTO public.user_roles (tenant_id,organization_id,user_id,role) VALUES ($1,$2,$3,'teacher')`, [T, S, id]);
    // Each person has just re-authenticated in their own session.
    await admin.query(
      `INSERT INTO public.session_reauth_proofs (tenant_id,user_id,session_id,authenticated_at) VALUES ($1,$2,$3,now())`,
      [T, id, sessionOf(id)],
    );
  }
  await admin.query(
    `INSERT INTO public.access_grants (tenant_id,organization_id,scope_kind,principal_id,role,operations,delegable,effective_from,status,version,granted_by,intent_id,request_digest,grant_key)
     VALUES ($1,$2,'SCHOOL',$3,'school_administrator',ARRAY['BP-GRANT-ISSUE-001'],false,now()-interval '1 day','ACTIVE',1,$4,$5,'wave-j-admin-digest','wave-j-admin-key')`,
    [T, S, ADMIN, AUTHOR, randomUUID()],
  );

  pool = new pg.Pool({ ...settings, max: 8, application_name: 'bp-wave-j-app' });
  prisma = new PrismaClient({ adapter: new PrismaPg(pool, { schema: 'public' }) });
  const audit = new AuditService(prisma);
  const grants = new ApproverGrantsService(prisma);
  const issuer = { tenantId: T, principalId: ADMIN, impersonated: false, mfaVerified: true };
  const publisherFor = (userId) =>
    new AdmissionsPolicyPublicationService(prisma, audit, new NamedApproverService(prisma, request(userId)), request(userId));
  const authorshipFor = (userId) =>
    new AdmissionsPublicationAuthorshipService(prisma, audit, new NamedApproverService(prisma, request(userId)), request(userId));
  // The keys of a set of values are the record's column names.
  const seedRecord = (tenant, school, kind, values, author) => {
    const columns = Object.keys(values);
    return admin.query(
      `INSERT INTO public.admission_publication_authorships (tenant_id,organization_id,kind,authored_by,intent_id,${columns.join(',')})
       VALUES ($1,$2,$3,$4,$5,${columns.map((_, i) => `$${i + 6}`).join(',')})`,
      [tenant, school, kind, author, `seed-${randomUUID()}`, ...Object.values(values)],
    );
  };
  const actor = (userId) => ({ tenantId: T, userId });

  const nominate = async (personId, kind) => {
    const from = new Date((await admin.query(`SELECT clock_timestamp() + interval '400 milliseconds' AS t`)).rows[0].t);
    const grant = await grants.issue(issuer, {
      organizationId: S, family: FAMILY[kind], personId, intentId: randomUUID(),
      effectiveFrom: from, effectiveTo: new Date(from.getTime() + 3_600_000), reason: 'School appointment recorded',
    });
    await admin.query('SELECT pg_sleep(0.5)');
    return grant.id;
  };
  const command = (kind, grantId, overrides = {}) => ({
    kind, ...VALUES[kind], organization_id: S, grant_id: grantId, base_version: 0,
    intent_id: `publish-${kind}`, signoff_ref: 'school-signoff-1', reason: 'School approved publication',
    effective_from: '2026-12-22T00:00:00.000Z', effective_to: null,
    evidence_provenance: [{ reference: 'approval-1', source_ref: 'school-record-1', recorded_by: AUTHOR, recorded_at: '2026-12-21T00:00:00.000Z' }],
    ...overrides,
  });
  const count = async (table) => (await admin.query(`SELECT count(*)::int AS n FROM public.${table}`)).rows[0].n;
  const rawInsert = (kind, grantId, signer, overrides = {}) => {
    const row = {
      tenant_id: T, organization_id: S, version: 2, signed_by: signer, grant_id: grantId,
      signoff_ref: 'raw', intent_id: `raw-${randomUUID()}`, reason: 'raw', effective_from: '2026-12-22T00:00:00Z',
      evidence_references: ['a'], evidence_source_refs: ['b'], evidence_recorded_by: [AUTHOR],
      evidence_recorded_at: ['2026-12-21T00:00:00.000Z'],
      ...VALUES[kind],
      ...(kind === 'EVIDENCE_CRITERIA' || kind === 'OFFER_TERMS' ? { policy_kind: kind } : {}),
      ...overrides,
    };
    const columns = Object.keys(row);
    return admin.query(
      `INSERT INTO public.${TABLE[kind]} (${columns.join(',')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(',')})`,
      Object.values(row),
    );
  };

  const jsonColumns = await admin.query(
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'admission_publication_authorships' AND data_type IN ('json','jsonb')`,
  );
  assert.deepEqual(jsonColumns.rows, [], 'the authorship record must hold no JSON column');
  // Each kind carries its own values, all of them and nothing of another kind.
  for (const [kind, values] of [
    ['EVIDENCE_CRITERIA', { deadline_policy_ref: 'deadline-1' }],
    ['EVIDENCE_CRITERIA', { ...VALUES.EVIDENCE_CRITERIA, terms_version: 'terms-1' }],
    ['OFFER_TERMS', VALUES.EXPIRY],
    ['OFFER_TERMS', { ...VALUES.OFFER_TERMS, allowed_evidence_purposes: ['identity'] }],
    ['EXPIRY', { ...VALUES.EXPIRY, capacity: 3 }],
    ['CAPACITY', { programme_id: PROGRAMME, period_id: PERIOD }],
    ['CAPACITY', { ...VALUES.CAPACITY, deadline_policy_ref: 'deadline-1' }],
  ])
    await assert.rejects(seedRecord(T, S, kind, values, AUTHOR), /admission_publication_authorships_values_check/);
  console.log('PASS authorship record: typed columns, no JSON column, one shape for each kind');
  const versionJson = await admin.query(
    `SELECT table_name, column_name FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = ANY($1) AND data_type IN ('json','jsonb')`,
    [[...new Set(Object.values(TABLE))]],
  );
  assert.deepEqual(versionJson.rows, [], 'the published versions must hold no JSON column');

  const nominations = {};
  const authorNominations = {};
  for (const kind of KINDS) {
    nominations[kind] = await nominate(APPROVER, kind);
    const dto = command(kind, nominations[kind]);
    await assert.rejects(publisherFor(APPROVER).publish(actor(APPROVER), dto), (e) => e.response?.code === 'APPROVER_WORK_AUTHOR_UNKNOWN');
    await assert.rejects(rawInsert(kind, nominations[kind], APPROVER, { version: 1 }), /no recorded author/);
    // A sibling school's record, and this school's record of other values, never stand in.
    await seedRecord(T, SIBLING, kind, VALUES[kind], AUTHOR);
    await assert.rejects(rawInsert(kind, nominations[kind], APPROVER, { version: 1 }), /no recorded author/);
    const other = kind === 'CAPACITY'
      ? { ...VALUES[kind], capacity: 9 }
      : { ...VALUES[kind], deadline_policy_ref: 'deadline-other' };
    await seedRecord(T, S, kind, other, AUTHOR);
    await assert.rejects(rawInsert(kind, nominations[kind], APPROVER, { version: 1 }), /no recorded author/);
    const record = { kind, ...VALUES[kind], organization_id: S, intent_id: `author-${kind}` };
    // Named for the family first: no role label makes an author.
    await assert.rejects(authorshipFor(AUTHOR).record(record), (e) => e.response?.code === 'APPROVER_NOT_NAMED');
    authorNominations[kind] = await nominate(AUTHOR, kind);
    const first = await authorshipFor(AUTHOR).record(record);
    assert.equal((await authorshipFor(AUTHOR).record(record)).id, first.id);
    // One changed value, in any column, is a value nobody recorded.
    const changed = {
      deadline_policy_ref: 'deadline-changed', terms_version: 'terms-changed', allowed_evidence_purposes: ['eligibility'],
      programme_id: randomUUID(), period_id: randomUUID(), capacity: 4,
    };
    for (const column of Object.keys(VALUES[kind]))
      await assert.rejects(rawInsert(kind, nominations[kind], APPROVER, { version: 1, [column]: changed[column] }), /no recorded author/, `${kind} ${column}`);
    const ownGrant = authorNominations[kind];
    await assert.rejects(publisherFor(AUTHOR).publish(actor(AUTHOR), { ...dto, grant_id: ownGrant }), (e) => e.response?.code === 'APPROVER_OWN_WORK');
    await assert.rejects(rawInsert(kind, ownGrant, AUTHOR, { version: 1 }), /author cannot publish own values/);
    await assert.rejects(publisherFor(ADMIN).publish(actor(ADMIN), dto), (e) => e.response?.code === 'APPROVER_NOT_NAMED');
    // Direct SQL: an incomplete evidence set is refused, whichever column is wrong.
    for (const [wrong, refusal] of [
      [{ evidence_references: [], evidence_source_refs: [], evidence_recorded_by: [], evidence_recorded_at: [] }, /requires recorded evidence/],
      [{ evidence_references: Array(101).fill('a'), evidence_source_refs: Array(101).fill('b'), evidence_recorded_by: Array(101).fill(AUTHOR), evidence_recorded_at: Array(101).fill('2026-12-21T00:00:00Z') }, /requires recorded evidence/],
      [{ evidence_references: ['a', 'a2'] }, /provenance is incomplete/],
      [{ evidence_source_refs: [] }, /provenance is incomplete/],
      [{ evidence_recorded_by: [AUTHOR, AUTHOR] }, /provenance is incomplete/],
      [{ evidence_recorded_at: [] }, /provenance is incomplete/],
      [{ evidence_references: [' '] }, /provenance is incomplete/],
      [{ evidence_source_refs: [null] }, /provenance is incomplete/],
      [{ evidence_recorded_by: [null] }, /provenance is incomplete/],
      [{ evidence_recorded_at: [null] }, /provenance is incomplete/],
      [{ evidence_recorded_at: ['infinity'] }, /provenance is incomplete/],
      [{ evidence_references: ['x'.repeat(241)] }, /value too long/],
      [{ evidence_source_refs: ['x'.repeat(241)] }, /value too long/],
    ])
      await assert.rejects(rawInsert(kind, nominations[kind], APPROVER, { version: 1, ...wrong }), refusal, `${kind} ${JSON.stringify(wrong).slice(0, 80)}`);
    const row = await publisherFor(APPROVER).publish(actor(APPROVER), dto);
    assert.equal(row.version, 1);
    assert.deepEqual(row.evidence_references, ['approval-1']);
    assert.deepEqual(row.evidence_source_refs, ['school-record-1']);
    assert.deepEqual(row.evidence_recorded_by, [AUTHOR]);
    assert.deepEqual(row.evidence_recorded_at.map((t) => t.toISOString()), ['2026-12-21T00:00:00.000Z']);
    assert.equal((await publisherFor(APPROVER).publish(actor(APPROVER), dto)).id, row.id);
    console.log(`PASS ${kind}: author and un-named refused; named approver published; replay returned version 1`);
  }

  // The purposes are a set: the signer's own record in another order still counts.
  const reversed = [...VALUES.EVIDENCE_CRITERIA.allowed_evidence_purposes].reverse();
  await seedRecord(T, S, 'EVIDENCE_CRITERIA', { ...VALUES.EVIDENCE_CRITERIA, allowed_evidence_purposes: reversed }, APPROVER);
  await assert.rejects(rawInsert('EVIDENCE_CRITERIA', nominations.EVIDENCE_CRITERIA, APPROVER), /author cannot publish own values/);
  console.log('PASS database guard: author school, recorded values and purpose set');

  // Direct SQL: only the matching family's nomination of the signer is consumable.
  for (const kind of KINDS) {
    const other = nominations[KINDS[(KINDS.indexOf(kind) + 1) % KINDS.length]];
    await assert.rejects(rawInsert(kind, other, APPROVER), /publication grant not found/);
    await assert.rejects(rawInsert(kind, nominations[kind], ADMIN), /publication grant not found/);
    await assert.rejects(rawInsert(kind, nominations[kind], APPROVER, { organization_id: SIBLING, version: 1 }), /publication grant not found/);
  }
  console.log('PASS database guard: other family, another signer and sibling school refused for all four');

  for (const sql of [
    `UPDATE public.admission_publication_authorships SET authored_by = '${APPROVER}'`,
    'DELETE FROM public.admission_publication_authorships',
    'TRUNCATE public.admission_publication_authorships',
  ]) await assert.rejects(admin.query(sql), /append-only/);
  for (const role of ['anon', 'authenticated']) {
    await admin.query(`SET ROLE ${role}`);
    await assert.rejects(admin.query('SELECT * FROM public.admission_publication_authorships'), /permission denied/);
    await admin.query('RESET ROLE');
  }
  console.log('PASS authorship record: append-only, no anon or authenticated access');

  // Contention. A holder keeps the school row; each contender is confirmed to be
  // waiting on a database lock before the next one starts, so order is real.
  const holder = await connect('bp-wave-j-holder');
  const waiting = async (n) => {
    for (let tries = 0; tries < 200; tries += 1) {
      const { rows } = await admin.query(`SELECT count(*)::int AS n FROM pg_stat_activity WHERE application_name = 'bp-wave-j-app' AND wait_event_type = 'Lock'`);
      if (rows[0].n >= n) return;
      await admin.query('SELECT pg_sleep(0.02)');
    }
    throw new Error(`expected ${n} waiting connections`);
  };
  const queued = async (hold, ...contenders) => {
    await holder.query('BEGIN');
    await holder.query(hold);
    const outcomes = [];
    try {
      for (const contender of contenders) {
        outcomes.push(contender().then((value) => ({ ok: true, value }), (error) => ({ ok: false, error })));
        await waiting(outcomes.length);
      }
    } finally {
      await holder.query('COMMIT');
    }
    return Promise.all(outcomes);
  };
  const schoolRow = `SELECT id FROM public.organizations WHERE id = '${S}' FOR UPDATE`;
  const grantLock = `SELECT pg_advisory_xact_lock(hashtextextended('access-role-grants:${T}:${S}', 0))`;
  const capacity = (overrides) => command('CAPACITY', nominations.CAPACITY, overrides);

  let outcomes = await queued(
    schoolRow,
    () => publisherFor(APPROVER).publish(actor(APPROVER), capacity({ base_version: 1, intent_id: 'race-a' })),
    () => publisherFor(APPROVER).publish(actor(APPROVER), capacity({ base_version: 1, intent_id: 'race-b' })),
  );
  assert.equal(outcomes.filter((o) => o.ok).length, 1);
  assert.match(outcomes.find((o) => !o.ok).error.message, /base version is stale/);
  console.log('PASS contention: two publications on one base, one version');

  // Reservation against a capacity reduction, in both orders.
  const terms = (await admin.query(`SELECT id FROM public.admission_policy_versions WHERE policy_kind = 'OFFER_TERMS'`)).rows[0].id;
  const offer = async (n) => {
    const application = (await admin.query(`INSERT INTO public.admission_applications (tenant_id,organization_id) VALUES ($1,$2) RETURNING id`, [T, S])).rows[0].id;
    const decision = (await admin.query(
      `INSERT INTO public.admission_decisions (tenant_id,organization_id,application_id,decided_by,outcome,reasons,base_versions,intent_id)
       VALUES ($1,$2,$3,$4,'ADMIT','["approved"]','{}',$5) RETURNING id`, [T, S, application, ADMIN, `decision-${n}`])).rows[0].id;
    return (await admin.query(
      `INSERT INTO public.admission_offers (tenant_id,organization_id,application_id,decision_id,policy_version_id,offer_version,terms_version,expires_at,local_deadline,issued_by,intent_id)
       VALUES ($1,$2,$3,$4,$5,1,'terms-1','2099-01-01T12:00:00Z','2099-01-01',$6,$7) RETURNING id`,
      [T, S, application, decision, terms, ADMIN, `offer-${n}`])).rows[0].id;
  };
  const reservations = new AdmissionsCapacityService(prisma, audit, { assert: () => Promise.resolve() });
  const reserve = (offerId, intent) => () =>
    reservations.reserve(T, offerId, { organization_id: S, programme_id: PROGRAMME, period_id: PERIOD, intent_id: intent }, ADMIN);
  await reserve(await offer(1), 'reserve-1')();
  const lower = (base, intent) => () =>
    publisherFor(APPROVER).publish(actor(APPROVER), capacity({ base_version: base, capacity: 1, intent_id: intent }));
  await authorshipFor(AUTHOR).record({ kind: 'CAPACITY', ...VALUES.CAPACITY, capacity: 1, organization_id: S, intent_id: 'author-capacity-1' });

  outcomes = await queued(schoolRow, reserve(await offer(2), 'reserve-2'), lower(2, 'lower-after'));
  assert.equal(outcomes[0].ok, true);
  assert.match(outcomes[1].error.message, /below active reservations/);
  console.log('PASS contention: reservation first, the reduction is refused and nothing is cancelled');

  await admin.query(`UPDATE public.admission_capacity_reservations SET state = 'RELEASED', released_at = now() WHERE intent_id = 'reserve-2'`);
  outcomes = await queued(schoolRow, lower(2, 'lower-first'), reserve(await offer(3), 'reserve-3'));
  assert.equal(outcomes[0].ok, true);
  assert.equal(outcomes[1].ok, false);
  assert.equal(outcomes[1].error.code, 'ADMISSIONS.CAPACITY.EXHAUSTED');
  const held = (await admin.query(`SELECT count(*)::int AS n FROM public.admission_capacity_reservations WHERE state = 'RESERVED'`)).rows[0].n;
  assert.equal(held, 1);
  console.log('PASS contention: reduction first, the queued reservation sees one place and is refused');

  // A withdrawal queued ahead of a publication wins; behind it, the version stays.
  const versions = () => count('admission_expiry_policy_versions');
  const expiry = (base, intent) => () =>
    publisherFor(APPROVER).publish(actor(APPROVER), command('EXPIRY', nominations.EXPIRY, { base_version: base, intent_id: intent }));
  const withdraw = () =>
    grants.revoke(issuer, { organizationId: S, family: FAMILY.EXPIRY, grantId: nominations.EXPIRY, intentId: randomUUID(), reason: 'Appointment ended' });
  outcomes = await queued(grantLock, expiry(1, 'before-withdrawal'), withdraw);
  assert.deepEqual(outcomes.map((o) => o.ok), [true, true]);
  assert.equal(await versions(), 2);
  nominations.EXPIRY = await nominate(APPROVER, 'EXPIRY');
  outcomes = await queued(grantLock, withdraw, expiry(2, 'after-withdrawal'));
  assert.equal(outcomes[0].ok, true);
  assert.equal(outcomes[1].ok, false);
  assert.match(outcomes[1].error.response.code, /^APPROVER_NOT_NAMED/);
  assert.equal(await versions(), 2);
  console.log('PASS contention: a withdrawal queued first refuses the publication; queued second it does not');

  // Lock order: publications racing naming and authorship never deadlock.
  nominations.EXPIRY = await nominate(APPROVER, 'EXPIRY');
  for (let round = 0; round < 10; round += 1) {
    const from = new Date(Date.now() + 60_000);
    const settled = await Promise.allSettled([
      expiry(2 + round, `loop-${round}`)(),
      grants.issue(issuer, { organizationId: S, family: 'progression.policy', personId: AUTHOR, intentId: randomUUID(), effectiveFrom: from, effectiveTo: new Date(from.getTime() + 60_000), reason: 'Loop' }),
      authorshipFor(AUTHOR).record({ kind: 'EXPIRY', deadline_policy_ref: `loop-${round}`, organization_id: S, intent_id: `loop-author-${round}` }),
    ]);
    assert.equal(settled[0].status, 'fulfilled', settled[0].reason?.message);
    assert.equal(settled[2].status, 'fulfilled', settled[2].reason?.message);
    for (const result of settled) assert.doesNotMatch(result.reason?.message ?? '', /deadlock/i);
  }
  console.log('PASS lock order: 10 rounds of publication, naming and authorship, no deadlock');
  console.log(`PASS wave j persistence: ${await count('admission_publication_authorships')} authorship rows, ${await count('audit_logs')} audit rows`);
} finally {
  await prisma?.$disconnect();
  await pool?.end().catch(() => undefined);
  await Promise.all(clients.map((client) => client.end()));
  if (started) run('pg_ctl', ['-D', data, '-m', 'immediate', '-w', 'stop']);
  rmSync(dir, { recursive: true, force: true });
}
