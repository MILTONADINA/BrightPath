import { randomUUID } from 'node:crypto';
import { prismaStub } from '../grades/prisma-stub.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import { jurisdictionScenarios } from './locale-policy-jurisdiction-lifecycle.scenarios.spec-helper';
import {
  startLifecycleDatabase,
  type LifecycleDatabase,
} from './locale-policy-pglite.spec-helper';

jest.setTimeout(600_000);

/** J127 against the real schema: every committed migration, real Prisma, real services. */
describe('J127 jurisdiction profile lifecycle on the migration chain', () => {
  let db: LifecycleDatabase;
  let prisma: PrismaService;
  beforeAll(async () => {
    db = await startLifecycleDatabase();
    prisma = await prismaStub(db.prisma);
  });
  afterAll(() => db?.stop());

  jurisdictionScenarios(
    () => prisma,
    async () => (await db.seedSchool(randomUUID())).tenantId,
  );

  const tables = [
    'jurisdiction_profiles',
    'jurisdiction_profile_drafts',
    'jurisdiction_profile_publications',
  ];

  it('[AC2][AC6] the database refuses to update, delete or truncate a record', async () => {
    for (const table of tables) {
      for (const statement of [
        `UPDATE ${table} SET created_at = now()`,
        `DELETE FROM ${table}`,
        `TRUNCATE ${table} CASCADE`,
      ])
        expect({ statement, out: await db.refusal(statement) }).toEqual({
          statement,
          out: 'locale.append_only',
        });
    }
  });

  it('[AC2][AC6] the database refuses a publication by its drafter', async () => {
    await expect(
      db.refusal(
        `INSERT INTO jurisdiction_profile_publications
           (tenant_id, profile_id, draft_id, effective_from, decision_ref, drafted_by, published_by)
         SELECT tenant_id, profile_id, draft_id, effective_from, decision_ref, drafted_by, drafted_by
           FROM jurisdiction_profile_publications LIMIT 1`,
      ),
    ).resolves.toContain('jurisdiction_profile_publications_separation_check');
  });

  it('[AC6] row security is enabled and client roles are granted nothing', async () => {
    for (const table of tables) {
      const [row] = await db.sql(
        `SELECT c.relrowsecurity AS rls,
                has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE') AS anon,
                has_table_privilege('authenticated', c.oid, 'SELECT, INSERT, UPDATE, DELETE') AS auth
           FROM pg_class c WHERE c.oid = $1::regclass`,
        [`public.${table}`],
      );
      expect({ table, ...row }).toEqual({
        table,
        rls: true,
        anon: false,
        auth: false,
      });
    }
  });
});
