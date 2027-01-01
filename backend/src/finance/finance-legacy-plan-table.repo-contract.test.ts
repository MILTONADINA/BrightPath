/**
 * feature-19 FR-034 on the whole migration chain (PGlite): the retired table is
 * closed to every application role, and the migration refuses while a row of it
 * is still named.
 */
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Prisma } from '@prisma/client';
import { startChainDb } from '../enrolment-read/enrolment-read-db.spec-helper';

const MIGRATION = join(
  __dirname,
  '../../../supabase/migrations/20261230031301_retire_subscription_plans.sql',
);

describe('feature-19 FR-034 retired subscription_plans', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;

  beforeAll(async () => {
    db = await startChainDb();
  }, 600_000);
  afterAll(async () => {
    await db?.stop();
  });

  it('is closed to every application role', async () => {
    const rows = await db.prisma.$queryRaw<{ open: boolean }[]>(Prisma.sql`
      SELECT bool_or(has_table_privilege(role, 'public.subscription_plans', privilege)) AS open
      FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) role,
        unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE']) privilege`);
    expect(rows[0].open).toBe(false);
  });

  it('refuses to run while a plan feature still names a row', async () => {
    const guard = readFileSync(MIGRATION, 'utf8').match(/DO \$\$[\s\S]*?\$\$;/);
    const id = randomUUID();
    await db.prisma.$executeRaw(Prisma.sql`
      INSERT INTO public.subscription_plans (id, name, code, tier, price_monthly, price_annually)
      VALUES (${id}::uuid, 'Old', ${`old-${id}`}, 'old', 1, 12)`);
    await db.prisma.$executeRaw(Prisma.sql`
      INSERT INTO public.plan_features (plan_id, feature_key, feature_name) VALUES (${id}::uuid, 'x', 'X')`);
    await expect(db.prisma.$executeRawUnsafe(guard![0])).rejects.toThrow(
      'still referenced',
    );
  });
});
