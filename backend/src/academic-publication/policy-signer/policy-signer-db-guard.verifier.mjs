// VERIFIER probe (J004). Replays the whole migration chain in PGlite and writes
// the policy table directly as service_role, the way the backend credential can.
// stdout: one JSON line mapping each attempt to 'accepted' or 'refused'.
import { randomUUID } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import process from 'node:process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const { replayChain } = await import(
  pathToFileURL(join(root, 'scripts/lib/pglite-whole-chain-replay.mjs')).href
);
const { db, failures } = await replayChain(join(root, 'supabase/migrations'));
if (failures.length) throw new Error(JSON.stringify(failures[0]));

const tenant = randomUUID();
const school = randomUUID();
await db.query(
  `INSERT INTO public.tenants (id, name, type, slug, country_code)
   VALUES ($1::uuid, 'v', 'school', $1::uuid::text, 'KE')`,
  [tenant],
);
await db.transaction(async (tx) => {
  await tx.query(
    `INSERT INTO public.organizations (id, tenant_id, name, type, is_active)
     VALUES ($1, $2, 's', 'school', true)`,
    [school, tenant],
  );
  await tx.query(
    `INSERT INTO public.schools (tenant_id, organization_id, name, type, level)
     VALUES ($1, $2, 's', 'k12', 'secondary')`,
    [tenant, school],
  );
});

const drafter = randomUUID();
const other = randomUUID();
const table = 'public.academic_publication_policies';
const insert = `INSERT INTO ${table}
  (tenant_id, organization_id, version, moderation_required, appeal_enabled,
   drafted_by, signed_by, signed_at)
  VALUES ($1, $2, $3, false, false, $4, $5, $6) RETURNING id`;
let version = 0;
const row = async (draftedBy) =>
  (
    await db.query(insert, [
      tenant,
      school,
      ++version,
      draftedBy,
      null,
      null,
    ])
  ).rows[0].id;
const unrecorded = await row(null);
const own = await row(drafter);

const results = {};
async function attempt(name, sql, params) {
  await db.exec('BEGIN');
  try {
    await db.exec('SET LOCAL ROLE service_role');
    await db.query(sql, params);
    results[name] = 'accepted';
  } catch {
    results[name] = 'refused';
  }
  await db.exec('ROLLBACK');
}

const sign = `UPDATE ${table} SET signed_by = $1, signed_at = now()`;
// Controls: the second person is accepted, the drafter as recorded is refused.
await attempt('secondPersonSigns', `${sign} WHERE id = $2`, [other, own]);
await attempt('drafterSigns', `${sign} WHERE id = $2`, [drafter, own]);
// AC2: no path signs a draft that has no recorded drafter.
await attempt('signUnrecordedDraft', `${sign} WHERE id = $2`, [
  drafter,
  unrecorded,
]);
await attempt('insertSignedUnrecorded', insert, [
  tenant,
  school,
  90,
  null,
  drafter,
  new Date().toISOString(),
]);
// AC1: the drafter cannot sign by changing who drafted in the same statement.
await attempt(
  'eraseDrafterAndSign',
  `${sign}, drafted_by = NULL WHERE id = $2`,
  [drafter, own],
);
await attempt(
  'rewriteDrafterAndSign',
  `${sign}, drafted_by = $3 WHERE id = $2`,
  [drafter, own, other],
);

await db.close();
process.stdout.write(`${JSON.stringify(results)}\n`);
