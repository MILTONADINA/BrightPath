// Run from the repository root. In-process only; no sockets, hosted database or credentials.
// The production policy and observation writers execute against SQL-backed test delegates.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const require = createRequire(resolve('backend/package.json'));
require('ts-node').register({ project: resolve('backend/tsconfig.json'), transpileOnly: true });
const { publishDeliveryPolicy } = require(resolve('backend/src/record-boundaries/report-cards/report-card-delivery-policy.helper.ts'));
const { writeDeliveryObservation } = require(resolve('backend/src/record-boundaries/report-cards/report-card-delivery-write.helper.ts'));
const { db, files, failures } = await replayChain(resolve('supabase/migrations'));
try {
  const baseline = JSON.parse(readFileSync('scripts/pglite-whole-chain-replay-baseline.json', 'utf8'));
  console.log(`PGLITE_REPLAY: ${files.length} migrations, ${failures.length} recorded substrate failures`);
  const known = JSON.stringify(baseline);
  for (const failure of failures) assert.ok(known.includes(failure.file), `Unexpected replay failure: ${failure.file}: ${failure.error}`);
  assert.ok(!failures.some(f => f.file === '20261222125000_report_card_delivery_policy_versions.sql'));

  const T = '10000000-0000-4000-8000-000000000001';
  const O = '20000000-0000-4000-8000-000000000001';
  const A = '30000000-0000-4000-8000-000000000001';
  const S = '30000000-0000-4000-8000-000000000002';
  const G = '30000000-0000-4000-8000-000000000003';
  const I = '40000000-0000-4000-8000-000000000001';
  const D = '50000000-0000-4000-8000-000000000001';
  const now = new Date('2026-12-22T12:00:00Z');
  await db.query(`INSERT INTO tenants (id,name,type,slug,country_code) VALUES ($1,'Synthetic school','school','delivery-proof','KE')`, [T]);
  await db.exec('BEGIN');
  await db.query(`INSERT INTO organizations (id,tenant_id,name,type) VALUES ($1,$2,'Synthetic leaf','school')`, [O,T]);
  await db.query(`INSERT INTO schools (tenant_id,organization_id,name) VALUES ($1,$2,'Synthetic leaf')`, [T,O]);
  await db.exec('COMMIT');
  for (const [id, name] of [[A,'Approver'],[S,'Preparer'],[G,'Recipient']]) {
    await db.query(`INSERT INTO users (id,tenant_id,email,first_name,last_name) VALUES ($1,$2,$3,$4,'Synthetic')`, [id,T,`${name}@example.invalid`,name]);
  }
  await db.query(`INSERT INTO students (id,tenant_id,organization_id,admission_number,first_name,last_name,date_of_birth,gender,enrollment_date)
    VALUES ($1,$2,$3,'learner-1','Synthetic','Learner','2015-01-01','female','2026-01-01')`, [S,T,O]);
  await db.query(`INSERT INTO guardians (id,tenant_id,user_id,first_name,last_name,phone_primary) VALUES ($1,$2,$1,'Synthetic','Guardian','0000000000')`, [G,T]);
  await db.query(`INSERT INTO student_guardians (tenant_id,student_id,guardian_id,relationship) VALUES ($1,$2,$3,'guardian')`, [T,S,G]);
  // Existing publication is a prerequisite, not a delivery seed or an invented publication ceremony.
  const term = await db.query(`SELECT id FROM terms WHERE tenant_id=$1 LIMIT 1`, [T]);
  let termId = term.rows[0]?.id;
  if (!termId) {
    const year = await db.query(`INSERT INTO academic_years (tenant_id,name,start_date,end_date,status) VALUES ($1,'Synthetic year','2026-01-01','2026-12-31','active') RETURNING id`, [T]);
    const result = await db.query(`INSERT INTO terms (tenant_id,academic_year_id,name,start_date,end_date,number) VALUES ($1,$2,'Synthetic term','2026-01-01','2026-12-31',1) RETURNING id`, [T,year.rows[0].id]);
    termId = result.rows[0].id;
  }
  await db.query(`INSERT INTO report_card_issues (id,tenant_id,organization_id,student_id,term_id,class_section_id,intent_id,intent_digest,content_digest,source_digests,policy_digest,template_id,template_hash,locale,fields,document,issued_by)
    VALUES ($1,$2,$3,$4,$5,$1,$1,repeat('a',64),repeat('b',64),'["source-1"]',repeat('c',64),'template-1',repeat('d',64),'en',ARRAY['subject'],'{}',$4)`, [I,T,O,S,termId]);

  const identifier = name => { assert.match(name, /^[a-z_]+$/); return `"${name}"`; };
  function delegate(table) {
    return {
      async findFirst({ where, orderBy }) {
        const values = [];
        const clauses = Object.entries(where).map(([name,value]) => {
          if (name === 'changes') {
            values.push(value.path[0], value.equals);
            return `changes ->> $${values.length-1} = $${values.length}`;
          }
          const operator = value && typeof value === 'object' && 'lte' in value ? '<=' : '=';
          values.push(operator === '<=' ? value.lte : value);
          return `${identifier(name)} ${operator} $${values.length}`;
        });
        const order = orderBy ? ` ORDER BY ${identifier(Object.keys(orderBy)[0])} DESC` : '';
        return (await db.query(`SELECT * FROM ${identifier(table)} WHERE ${clauses.join(' AND ')}${order} LIMIT 1`, values)).rows[0] ?? null;
      },
      async create({data}) {
        const entries = Object.entries(data);
        const jsonFields = new Set(['changes']);
        const values = entries.map(([name,value]) => jsonFields.has(name) ? JSON.stringify(value) : value);
        const columns = entries.map(([name]) => identifier(name));
        return (await db.query(`INSERT INTO ${identifier(table)} (${columns.join(',')}) VALUES (${values.map((_,i)=>`$${i+1}`).join(',')}) RETURNING *`, values)).rows[0];
      },
    };
  }
  const tx = {
    report_card_delivery_policy_drafts: delegate('report_card_delivery_policy_drafts'),
    report_card_delivery_policy_versions: delegate('report_card_delivery_policy_versions'),
    report_card_issues: delegate('report_card_issues'),
    report_card_issue_deliveries: delegate('report_card_issue_deliveries'),
    audit_logs: delegate('audit_logs'),
    student_guardians: { async findFirst({where}) {
      const result = await db.query(`SELECT g.user_id, l.relationship FROM student_guardians l JOIN guardians g ON g.id=l.guardian_id
        WHERE l.tenant_id=$1 AND l.student_id=$2 AND l.guardian_id=$3 AND g.tenant_id=$4 AND g.user_id IS NOT NULL`,
      [where.tenant_id, where.student_id, where.guardian_id, where.guardians.is.tenant_id]);
      return result.rows[0] ? {relationship: result.rows[0].relationship, guardians: {user_id: result.rows[0].user_id}} : null;
    } },
  };
  const actor = { tenantId:T, organizationId:O, personId:A, scope:{tenantWide:false,organizationIds:[O]} };
  const evidence = { reason:'Reviewed channel outcome', evidence:'Desk observation one', provenance:'Institution delivery desk', subjectId:S };
  const policyInput = {...evidence,intentId:I,baseVersion:0,channels:['email'],recipientRelationships:['guardian'],effectiveFrom:now,effectiveTo:null};
  async function atomic(work) {
    await db.exec('BEGIN');
    try { const value = await work(); await db.exec('COMMIT'); return value; }
    catch (error) { await db.exec('ROLLBACK'); throw error; }
  }
  const policy = await atomic(() => publishDeliveryPolicy(tx,actor,policyInput,now));
  const input = {...evidence,intentId:D,issueId:I,recipientGuardianId:G,channel:'email',state:'FAILED',failureCode:'PROVIDER_UNAVAILABLE',supersedesId:null};
  const recorded = await atomic(() => writeDeliveryObservation(tx,actor,input,now));
  const replay = await atomic(() => writeDeliveryObservation(tx,actor,input,now));
  assert.equal(replay.id,recorded.id);
  const readback = await db.query(`SELECT d.state,i.publication_state,a.changes FROM report_card_issue_deliveries d
    JOIN report_card_issues i ON i.id=d.issue_id JOIN audit_logs a ON a.resource_id=d.id
    WHERE d.id=$1 AND d.tenant_id=$2 AND d.organization_id=$3`, [D,T,O]);
  assert.equal(readback.rows.length,1);
  assert.equal(readback.rows[0].state,'FAILED');
  assert.equal(readback.rows[0].publication_state,'PUBLISHED');
  assert.equal(readback.rows[0].changes.policy_version_id,policy.id);
  console.log('PGLITE_WRITER_PASS: production policy + delivery writers persisted one failed delivery, replayed once, publication stayed PUBLISHED and audit pinned policy');
  const failingTx = { ...tx, audit_logs: { ...tx.audit_logs, create: async () => { throw new Error('audit unavailable'); } } };
  await assert.rejects(atomic(() => writeDeliveryObservation(failingTx,actor,{...input,intentId:'50000000-0000-4000-8000-000000000002'},now)),/audit unavailable/);
  const count = await db.query('SELECT count(*)::int AS n FROM report_card_issue_deliveries');
  assert.equal(count.rows[0].n,1);
  console.log('PGLITE_ATOMIC_PASS: failed audit rolled back the appended delivery');
  for (const table of ['report_card_delivery_policy_versions','report_card_issue_deliveries']) {
    await assert.rejects(db.query(`UPDATE ${table} SET tenant_id=tenant_id`),/append_only/);
    await assert.rejects(db.query(`DELETE FROM ${table}`),/append_only/);
    await assert.rejects(db.query(`TRUNCATE ${table}`),/append_only/);
  }
  await assert.rejects(db.query(`INSERT INTO report_card_delivery_policy_versions
    (tenant_id,organization_id,version_no,intent_id,intent_digest,channels,recipient_relationships,effective_from,prepared_by,published_by,reason,evidence,provenance)
    VALUES ($1,$2,2,gen_random_uuid(),repeat('a',64),ARRAY['email'],ARRAY['guardian'],now(),$3,$3,'r','e','p')`,[T,O,A]),/independent_ck/);
  // Without schema USAGE (absent on the replay substrate) every table is refused for the
  // wrong reason: grant it, then require the refusal to name the table.
  await db.exec('GRANT USAGE ON SCHEMA public TO authenticated');
  await db.exec('SET ROLE authenticated');
  await assert.rejects(db.query('SELECT * FROM public.report_card_delivery_policy_versions'),/permission denied for table/);
  await db.exec('RESET ROLE');
  console.log('PGLITE_GUARDS_PASS: immutable policy and delivery history, self-approval CHECK and direct-client denial');

  // FR-045: the draft writer and the publication read, against the migrated table.
  const { saveDeliveryDraft, publicationFromDraft } = require(resolve('backend/src/record-boundaries/report-cards/report-card-delivery-draft.helper.ts'));
  const preparer = { ...actor, personId: S };
  const draftInput = { intentId: D, channels: ['email'], recipientRelationships: ['guardian'], effectiveFrom: new Date('2027-01-01T00:00:00Z'), effectiveTo: null, reason: 'r', evidence: 'e', provenance: 'p' };
  const saved = await atomic(() => saveDeliveryDraft(tx, preparer, draftInput, now));
  const again = await atomic(() => saveDeliveryDraft(tx, preparer, draftInput, now));
  assert.equal(again.id, saved.id);
  const publication = await publicationFromDraft(tx, actor, { draftId: saved.id, intentId: D, baseVersion: 1, reason: 'r', evidence: 'e', provenance: 'p' });
  assert.equal(publication.subjectId, S);
  const second = await atomic(() => publishDeliveryPolicy(tx, actor, publication, now));
  assert.equal(second.prepared_by, S);
  await db.exec('RESET ROLE');
  for (const statement of ['UPDATE', 'DELETE', 'TRUNCATE']) {
    const sql = statement === 'UPDATE' ? 'UPDATE report_card_delivery_policy_drafts SET reason=reason'
      : statement === 'DELETE' ? 'DELETE FROM report_card_delivery_policy_drafts' : 'TRUNCATE report_card_delivery_policy_drafts';
    await assert.rejects(db.query(sql), /append_only/);
  }
  await db.exec('SET ROLE authenticated');
  await assert.rejects(db.query('SELECT * FROM public.report_card_delivery_policy_drafts'), /permission denied for table/);
  await db.exec('RESET ROLE');
  console.log('PGLITE_DRAFT_PASS: draft saved once, published by another person with the stored preparer, append-only and denied to client roles');
} finally { await db.close(); }
