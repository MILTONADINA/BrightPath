// Q5 / INV-TENANCY-002: whole-chain, Docker-free persistence and database refusal proof.
// Run from repository root with node --test; this is not a backend Jest mount test.
import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { replayChain } from '../../../../scripts/lib/pglite-whole-chain-replay.mjs';

const families = [
  'staff_research_qualification',
  'supervisor_conflict',
  'lecturer_qualification',
  'delivery_provider',
  'achievement',
  'prerequisite_waiver',
];
const POLICY = 'university_qualification_policies';
const FACT = 'university_qualification_facts';
const tenant = randomUUID(),
  school = randomUUID(),
  programme = randomUUID(),
  actor = randomUUID(),
  subject = randomUUID();
async function insert(db, table, data) {
  const columns = Object.keys(data);
  return (
    await db.query(
      `INSERT INTO public.${table} (${columns.join(',')}) VALUES (${columns.map((_, i) => '$' + (i + 1)).join(',')}) RETURNING *`,
      columns.map((k) => data[k]),
    )
  ).rows[0];
}
function policy(family) {
  return {
    id: randomUUID(),
    tenant_id: tenant,
    organization_id: school,
    family,
    programme_id: programme,
    version: 1,
    supersedes_id: null,
    codes: ['institution-code'],
    effective_from: '2026-12-22T12:00:00Z',
    effective_to: '2027-12-22T12:00:00Z',
    reason: 'Institution-published policy',
    evidence: JSON.stringify([
      {
        reference: 'document-1',
        version: '1',
        recorded_from: 'school-register',
      },
    ]),
    actor_id: actor,
    intent_id: 'policy-' + family,
    request: 'policy-1',
  };
}
function fact(p) {
  const declaration = p.family === 'supervisor_conflict';
  return {
    id: randomUUID(),
    tenant_id: tenant,
    organization_id: school,
    family: p.family,
    programme_id: programme,
    subject_id: subject,
    subject_person_id: subject,
    criterion: 'institution-code',
    purpose: declaration ? 'examination' : 'academic',
    related_person_id: declaration ? randomUUID() : null,
    version: 1,
    supersedes_id: null,
    policy_id: p.id,
    declaration_id: null,
    state: declaration ? 'declared' : 'accepted',
    effective_from: p.effective_from,
    effective_to: p.effective_to,
    reason: 'Independently checked evidence',
    evidence: p.evidence,
    details: JSON.stringify(
      declaration ? { disclosure: 'clear', acceptance: 'accepted' } : {},
    ),
    actor_id: declaration ? subject : actor,
    intent_id: 'fact-' + p.family,
    request: 'fact-1',
  };
}

test('whole-chain governed qualification persistence', async (t) => {
  const { db, failures, files } = await replayChain(
    resolve('supabase/migrations'),
  );
  try {
    assert.deepEqual(failures, []);
    assert.ok(
      files.includes('20261222154000_university_qualification_governance.sql'),
    );
    console.log(`PERSISTENCE replayed ${files.length} migrations; failures=0`);
    await db.query(
      `INSERT INTO public.tenants(id,name,type,slug,country_code) VALUES($1,'Qualification fixture','school','qualification-fixture','KE')`,
      [tenant],
    );
    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO public.organizations(id,tenant_id,name,type) VALUES($1,$2,'Qualification school','school')`,
        [school, tenant],
      );
      await tx.query(
        `INSERT INTO public.schools(tenant_id,organization_id,name,type,level) VALUES($1,$2,'Qualification school','k12','secondary')`,
        [tenant, school],
      );
    });
    for (const family of families)
      await t.test(family, async () => {
        const p = policy(family);
        await insert(db, POLICY, p);
        const f = fact(p);
        const original = await insert(db, FACT, f);
        assert.equal(original.policy_id, p.id);
        assert.equal(original.reason, f.reason);
        assert.deepEqual(original.evidence, JSON.parse(f.evidence));
        await assert.rejects(
          insert(db, FACT, { ...f, id: randomUUID() }),
          /uq_qualification_fact_(version|intent)/,
        );
        const corrected = {
          ...f,
          id: randomUUID(),
          version: 2,
          supersedes_id: f.id,
          intent_id: 'correction-' + family,
          state: family === 'supervisor_conflict' ? 'clear' : 'revoked',
          actor_id: actor,
          declaration_id: family === 'supervisor_conflict' ? f.id : null,
        };
        await insert(db, FACT, corrected);
        assert.equal(
          (
            await db.query(`SELECT state FROM public.${FACT} WHERE id=$1`, [
              f.id,
            ])
          ).rows[0].state,
          f.state,
        );
        await assert.rejects(
          insert(db, FACT, {
            ...corrected,
            id: randomUUID(),
            version: 4,
            intent_id: 'stale-' + family,
          }),
          /QUALIFICATION_LINEAGE_CONFLICT/,
        );
        await assert.rejects(
          insert(db, FACT, {
            ...corrected,
            id: randomUUID(),
            organization_id: randomUUID(),
            intent_id: 'foreign-' + family,
          }),
          /foreign key|QUALIFICATION_(LINEAGE_CONFLICT|DECLARATION_REQUIRED)/,
        );
        await assert.rejects(
          insert(db, FACT, {
            ...f,
            id: randomUUID(),
            criterion: 'self-check',
            state: family === 'supervisor_conflict' ? 'revoked' : 'accepted',
            actor_id: subject,
            intent_id: 'self-' + family,
          }),
          /check constraint/,
        );
        const replacement = {
          ...p,
          id: randomUUID(),
          version: 2,
          supersedes_id: p.id,
          intent_id: 'policy-2-' + family,
        };
        await insert(db, POLICY, replacement);
        assert.equal(
          (
            await db.query(`SELECT policy_id FROM public.${FACT} WHERE id=$1`, [
              f.id,
            ])
          ).rows[0].policy_id,
          p.id,
        );
        console.log(
          `PERSISTENCE ${family}: write/read, duplicate, supersession, self-approval and scope PASS`,
        );
      });
    await t.test('immutable histories and closed client access', async () => {
      for (const table of [POLICY, FACT]) {
        for (const sql of [
          `UPDATE public.${table} SET reason='changed'`,
          `DELETE FROM public.${table}`,
          `TRUNCATE public.${table} CASCADE`,
        ])
          await assert.rejects(db.exec(sql), /QUALIFICATION_HISTORY_IMMUTABLE/);
        assert.equal(
          (
            await db.query(
              `SELECT relrowsecurity FROM pg_class WHERE oid=$1::regclass`,
              ['public.' + table],
            )
          ).rows[0].relrowsecurity,
          true,
        );
        for (const role of ['anon', 'authenticated'])
          assert.equal(
            (
              await db.query(
                `SELECT has_table_privilege($1,$2,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') AS allowed`,
                [role, 'public.' + table],
              )
            ).rows[0].allowed,
            false,
          );
        assert.equal(
          (
            await db.query(
              `SELECT has_table_privilege('service_role',$1,'UPDATE,DELETE,TRUNCATE') AS allowed`,
              ['public.' + table],
            )
          ).rows[0].allowed,
          false,
        );
      }
      console.log('PERSISTENCE immutable histories and RLS PASS');
    });
    await t.test(
      'examiner clearance cannot be fabricated without accepted self disclosure',
      async () => {
        const p = await db.query(
          `SELECT * FROM public.${POLICY} WHERE family='supervisor_conflict' AND version=1`,
        );
        const raw = fact(p.rows[0]);
        raw.intent_id = 'refused-examiner';
        raw.details = JSON.stringify({
          disclosure: 'clear',
          acceptance: 'refused',
        });
        await insert(db, FACT, raw);
        await assert.rejects(
          insert(db, FACT, {
            ...raw,
            id: randomUUID(),
            version: 2,
            supersedes_id: raw.id,
            declaration_id: raw.id,
            state: 'clear',
            actor_id: actor,
            intent_id: 'fabricated-clear',
          }),
          /QUALIFICATION_CONFLICT_NOT_CLEARED/,
        );
        console.log('PERSISTENCE examiner acceptance PASS');
      },
    );
  } finally {
    await db.close();
  }
});
