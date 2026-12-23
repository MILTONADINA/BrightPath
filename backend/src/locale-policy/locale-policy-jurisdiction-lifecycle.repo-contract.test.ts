import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseScopeClassDeclarations } from '../common/domain-persistence-contract/migration-replay.helper';
import {
  columnOf,
  parsePrismaModels,
} from '../common/domain-persistence-contract/prisma-schema-parser.helper';
import { reviewModelScope } from '../common/domain-persistence-contract/scope-class.helper';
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
    'locale_policy_jurisdiction_intents',
  ];

  const intent = (table: string, operation: string, tenant: string) =>
    `INSERT INTO public.${table}
       (${tenant ? 'tenant_id, ' : ''}actor_id, operation, intent_id, effect_digest, record_id)
     VALUES (${tenant ? `'${tenant}', ` : ''}'${randomUUID()}', '${operation}',
       '${randomUUID()}', 'd', '${randomUUID()}')`;

  it('[LC-007] neither intent table takes the rows of the other', async () => {
    const tenant = (await db.seedSchool(randomUUID())).tenantId;
    const own = 'locale_policy_jurisdiction_intents';
    const platform = 'locale_policy_control_intents';
    await expect(
      db.refusal(intent(platform, 'LOCALE_JURISDICTION_DRAFT', '')),
    ).resolves.toContain('locale_policy_control_intents_operation_check');
    await expect(
      db.refusal(intent(own, 'LOCALE_VARIANT_DRAFT', tenant)),
    ).resolves.toContain('locale_policy_jurisdiction_intents_operation_check');
    await expect(
      db.refusal(intent(own, 'LOCALE_JURISDICTION_DRAFT', '')),
    ).resolves.toContain('tenant_id');
    await expect(
      db.refusal(intent(own, 'LOCALE_JURISDICTION_DRAFT', randomUUID())),
    ).resolves.toContain('locale_policy_jurisdiction_intents_tenant_id_fkey');
  });

  // FR-014, by the persistence contract's own classification.
  it('[LC-007] the persistence contract reads one table as tenant, one as control plane', () => {
    const root = join(__dirname, '..', '..', '..');
    const models = parsePrismaModels(
      readFileSync(join(root, 'backend/prisma/schema.prisma'), 'utf8'),
    );
    const migrations = join(root, 'supabase/migrations');
    const declarations = parseScopeClassDeclarations(
      readdirSync(migrations)
        .filter((name) => name.endsWith('.sql'))
        .sort()
        .map((name) => ({
          name,
          text: readFileSync(join(migrations, name), 'utf8'),
        })),
    );
    const classOf = (table: string) => {
      const model = models.find((entry) => entry.table === table);
      if (!model) throw new Error(`no model ${table}`);
      return {
        declared: declarations.get(table)?.declaredClass ?? null,
        tenant: columnOf(model, 'tenant_id')?.optional ?? null,
        findings: reviewModelScope(model, declarations.get(table)).map(
          (finding) => finding.reason,
        ),
      };
    };
    expect(classOf('locale_policy_jurisdiction_intents')).toEqual({
      declared: null,
      tenant: false,
      findings: [],
    });
    expect(classOf('locale_policy_control_intents')).toEqual({
      declared: 'CONTROL_PLANE',
      tenant: null,
      // The independent review of the platform-only table is recorded at the join.
      findings: ['CLOSED_CLASS_CONTRACT_UNREVIEWED'],
    });
  });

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
