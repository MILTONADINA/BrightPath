import { prismaStub } from '../grades/prisma-stub.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  FIRST,
  legalHoldScenarios,
  SECOND,
  STAFF,
  UNNAMED,
} from './locale-policy-legal-hold.scenarios.spec-helper';
import {
  startLifecycleDatabase,
  type LifecycleDatabase,
} from './locale-policy-pglite.spec-helper';

jest.setTimeout(600_000);

/** J128 against the real schema: every committed migration, real Prisma, real services. */
describe('J128 legal hold lifecycle on the migration chain', () => {
  let db: LifecycleDatabase;
  let prisma: PrismaService;
  beforeAll(async () => {
    db = await startLifecycleDatabase();
    prisma = await prismaStub(db.prisma);
    await db.seedPeople([STAFF, FIRST, SECOND, UNNAMED]);
  });
  afterAll(() => db?.stop());

  legalHoldScenarios(
    () => prisma,
    (tenantId) => db.seedSchool(tenantId),
  );

  const tables = [
    'privacy_legal_hold_drafts',
    'privacy_legal_hold_publications',
    'privacy_legal_hold_lifts',
  ];

  it('[AC2][AC6] the database refuses to update, delete or truncate a record', async () => {
    for (const table of tables)
      for (const statement of [
        `UPDATE ${table} SET created_at = now()`,
        `DELETE FROM ${table}`,
        `TRUNCATE ${table} CASCADE`,
      ])
        expect({ statement, out: await db.refusal(statement) }).toEqual({
          statement,
          out: 'locale.append_only',
        });
    for (const statement of [
      'UPDATE privacy_legal_holds SET ground = ground',
      'UPDATE privacy_legal_holds SET released_at = NULL WHERE released_at IS NOT NULL',
      'DELETE FROM privacy_legal_holds',
    ])
      expect(await db.refusal(statement)).toBe('locale.legal_hold_append_only');
    expect(await db.refusal('TRUNCATE privacy_legal_holds CASCADE')).toBe(
      'locale.append_only',
    );
  });

  it('[AC2][AC6] the database refuses a placer who drafted, or who lifts', async () => {
    await expect(
      db.refusal(
        `INSERT INTO privacy_legal_hold_publications
           (tenant_id, organization_id, hold_id, draft_id, drafted_by, published_by)
         SELECT tenant_id, organization_id, hold_id, draft_id, published_by, published_by
           FROM privacy_legal_hold_publications LIMIT 1`,
      ),
    ).resolves.toContain('privacy_legal_hold_publications_separation_check');
    await expect(
      db.refusal(
        `INSERT INTO privacy_legal_hold_lifts
           (tenant_id, organization_id, hold_id, placed_by, lifted_by, reason, evidence_ref)
         SELECT tenant_id, organization_id, id, created_by, created_by, 'r', 'e'
           FROM privacy_legal_holds LIMIT 1`,
      ),
    ).resolves.toContain('privacy_legal_hold_lifts_separation_check');
  });

  it('[AC6] row security is enabled and client roles are granted nothing', async () => {
    for (const table of [...tables, 'privacy_legal_holds']) {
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
