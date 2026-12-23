// VERIFIER probe (J004). Replays the whole migration chain in PGlite and writes
// the policy table directly as service_role, the way the backend credential can.
// stdout: one JSON line mapping each attempt to 'accepted' or 'refused', and
// `reason.<attempt>` to the database's refusal message.
import { readdirSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import process from 'node:process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const { replayChain, MIGRATION_FILE } = await import(
  pathToFileURL(join(root, 'scripts/lib/pglite-whole-chain-replay.mjs')).href
);
// Stop after the drafter column, so a signed row with no drafter can be written
// as the previous release left it; the rest of the chain applies after that.
const DRAFTER_MIGRATION = '20261223013000_publication_policy_drafter.sql';
const migrations = join(root, 'supabase/migrations');
const { db, failures } = await replayChain(migrations, {
  upTo: DRAFTER_MIGRATION,
});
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
const legacySigned = (
  await db.query(insert, [
    tenant,
    school,
    ++version,
    null,
    other,
    new Date().toISOString(),
  ])
).rows[0].id;
for (const file of readdirSync(migrations)
  .filter((name) => MIGRATION_FILE.test(name) && name > DRAFTER_MIGRATION)
  .sort())
  await db.exec(readFileSync(join(migrations, file), 'utf8'));
const unrecorded = await row(null);
const own = await row(drafter);

const results = {};
async function attempt(name, sql, params) {
  await db.exec('BEGIN');
  try {
    await db.exec('SET LOCAL ROLE service_role');
    const { affectedRows, rows } = await db.query(sql, params);
    results[name] = affectedRows || rows.length ? 'accepted' : 'no row';
  } catch (error) {
    results[name] = 'refused';
    results[`reason.${name}`] = String(error.message);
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
// Siblings: the drafter changed on its own, and a legacy signature replaced.
const redraft = `UPDATE ${table} SET drafted_by = $1 WHERE id = $2`;
await attempt('rewriteDrafterOnly', redraft, [other, own]);
await attempt('eraseDrafterOnly', redraft, [null, own]);
await attempt('recordDrafterAfterwards', redraft, [other, unrecorded]);
await attempt('replaceUnrecordedSignature', `${sign} WHERE id = $2`, [
  drafter,
  legacySigned,
]);
// Each half of the signature on its own.
await attempt(
  'replaceUnrecordedSigner',
  `UPDATE ${table} SET signed_by = $1 WHERE id = $2`,
  [drafter, legacySigned],
);
await attempt(
  'redateUnrecordedSignature',
  `UPDATE ${table} SET signed_at = now() WHERE id = $1`,
  [legacySigned],
);
// A row that is already signed keeps its recorded drafter, or its lack of one.
const signedByTwo = (
  await db.query(insert, [
    tenant,
    school,
    ++version,
    drafter,
    other,
    new Date().toISOString(),
  ])
).rows[0].id;
await attempt('eraseDrafterOfSignedRow', redraft, [null, signedByTwo]);
await attempt('rewriteDrafterOfSignedRow', redraft, [other, signedByTwo]);
await attempt('recordDrafterOnLegacySigned', redraft, [drafter, legacySigned]);
// Controls: nothing legitimate is over-refused.
await attempt(
  'supersedeLegacySigned',
  `UPDATE ${table} SET superseded_at = now() WHERE id = $1`,
  [legacySigned],
);
await attempt('insertSignedBySecondPerson', insert, [
  tenant,
  school,
  91,
  drafter,
  other,
  new Date().toISOString(),
]);

await db.close();
process.stdout.write(`${JSON.stringify(results)}\n`);
