import { prismaStub } from '../grades/prisma-stub.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  startLifecycleDatabase,
  type LifecycleDatabase,
} from './locale-policy-pglite.spec-helper';
import { variantScenarios } from './locale-policy-variant-lifecycle.scenarios.spec-helper';

jest.setTimeout(600_000);

/** J126 against the real schema: every committed migration, real Prisma, real services. */
describe('J126 schema variant lifecycle on the migration chain', () => {
  let db: LifecycleDatabase;
  let prisma: PrismaService;
  beforeAll(async () => {
    db = await startLifecycleDatabase();
    prisma = await prismaStub(db.prisma);
  });
  afterAll(() => db?.stop());

  it('[AC6] the whole chain replays with no failure', () => {
    expect(db.failures).toEqual([]);
    expect(db.files).toBeGreaterThan(600);
  });

  variantScenarios(() => prisma);

  const tables = [
    'institution_schema_variants',
    'institution_schema_variant_drafts',
    'institution_schema_variant_publications',
    'locale_policy_control_intents',
  ];

  it('[AC2][AC6] the database refuses to update, delete or truncate a record', async () => {
    for (const table of tables) {
      const [{ n }] = await db.sql(`SELECT count(*)::int AS n FROM ${table}`);
      expect(n).toBeGreaterThan(0);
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
        `INSERT INTO institution_schema_variant_publications
           (variant_id, draft_id, kind, code, effective_from, decision_ref, drafted_by, published_by)
         SELECT variant_id, draft_id, kind, code || 'x', effective_from, decision_ref, drafted_by, drafted_by
           FROM institution_schema_variant_publications LIMIT 1`,
      ),
    ).resolves.toContain(
      'institution_schema_variant_publications_separation_check',
    );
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
