/**
 * Replays the chain up to the migration before the split, drafts rows in dev's
 * one-table shape, applies the split twice and prints what the database holds.
 */
const { readdirSync, readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');

const FILE = '20261230013400_split_platform_default_subscription_policy_drafts.sql';
const TENANT = '55555555-5555-4555-8555-555555555555';
const PERSON = '11111111-1111-4111-8111-111111111111';
const SECOND = '22222222-2222-4222-8222-222222222222';
const POLICY = '66666666-6666-4666-8666-666666666666';
const filled = process.argv[2] === 'filled';

async function main() {
  const root = resolve(__dirname, '../../../..');
  const dir = resolve(root, 'supabase/migrations');
  const { replayChain } = await import(
    pathToFileURL(resolve(root, 'scripts/lib/pglite-whole-chain-replay.mjs'))
      .href
  );
  const before = readdirSync(dir)
    .filter((f) => f < FILE)
    .sort()
    .pop();
  const { db } = await replayChain(dir, { upTo: before });
  if (filled) {
    await db.exec(`
      INSERT INTO public.tenants (id, name, slug, type, country_code)
        VALUES ('${TENANT}', 'Test School', 'test-school', 'school', 'KE');
      INSERT INTO public.subscription_policies (id, tenant_id, policy_version,
          skew_tolerance_seconds, effective_at, reason, approved_by)
        VALUES ('${POLICY}', NULL, 1, 60, now(), 'first', '${SECOND}');
      INSERT INTO public.subscription_policy_drafts (tenant_id, intent_id,
          skew_tolerance_seconds, effective_at, reason, drafted_by,
          published_policy_id, published_by, published_at)
        VALUES (NULL, gen_random_uuid(), 60, now(), 'platform', '${PERSON}',
          '${POLICY}', '${SECOND}', now());
      INSERT INTO public.subscription_policy_drafts (tenant_id, intent_id,
          skew_tolerance_seconds, effective_at, reason, drafted_by)
        VALUES ('${TENANT}', gen_random_uuid(), 60, now(), 'school', '${PERSON}');
    `);
  }
  const sql = readFileSync(resolve(dir, FILE), 'utf8');
  await db.exec(sql);
  await db.exec(sql);
  const all = async (query) => (await db.query(query)).rows;
  const refused = async (query) => {
    try {
      await db.exec(query);
      return false;
    } catch {
      return true;
    }
  };
  // As the service role: a draft cannot arrive already published.
  const asService = async (query) => {
    await db.exec('SET ROLE service_role');
    try {
      return await refused(query);
    } finally {
      await db.exec('RESET ROLE');
    }
  };
  const draft = (table, scope, published) =>
    `INSERT INTO public.${table} (${scope ? 'tenant_id, ' : ''}intent_id,
        skew_tolerance_seconds, effective_at, reason, drafted_by
        ${published ? ', published_policy_id, published_by, published_at' : ''})
      VALUES (${scope ? `'${TENANT}', ` : ''}gen_random_uuid(), 60, now(), 'new', '${PERSON}'
        ${published ? `, '${POLICY}', '${SECOND}', now()` : ''})`;
  const platformTable = 'platform_default_subscription_policy_drafts';
  const inserts = filled
    ? {
        platformPublished: await asService(draft(platformTable, false, true)),
        schoolPublished: await asService(
          draft('subscription_policy_drafts', true, true),
        ),
        platformNew: await asService(draft(platformTable, false, false)),
      }
    : null;
  const out = {
    inserts,
    school: await all(
      'SELECT reason FROM public.subscription_policy_drafts ORDER BY reason',
    ),
    platform: await all(
      `SELECT reason, published_policy_id FROM public.platform_default_subscription_policy_drafts WHERE reason <> 'new'`,
    ),
    nullable: await all(
      `SELECT is_nullable FROM information_schema.columns WHERE table_name = 'subscription_policy_drafts' AND column_name = 'tenant_id'`,
    ),
    serviceDelete: await all(
      `SELECT has_table_privilege('service_role', 'public.platform_default_subscription_policy_drafts', 'DELETE') AS d,
              has_table_privilege('service_role', 'public.subscription_policy_drafts', 'DELETE') AS s`,
    ),
    truncateRefused: await refused(
      'TRUNCATE public.platform_default_subscription_policy_drafts',
    ),
    editRefused: filled
      ? await refused(
          `UPDATE public.subscription_policy_drafts SET reason = 'changed'`,
        )
      : null,
  };
  process.stdout.write(`\n${JSON.stringify(out)}\n`);
  await db.close();
}

main().catch((error) => {
  process.stderr.write(String(error && error.message));
  process.exit(1);
});
