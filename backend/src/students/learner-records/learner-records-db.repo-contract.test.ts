/**
 * LR-AC-1, 2, 3 and 5: the learner record services against PostgreSQL (PGlite)
 * that replayed the repository's whole migration chain, through the real
 * PrismaService. Gate [84] runs it (INV-VERIFY-010).
 */
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../../release-authority/testing/release-authority-pglite.fixtures';
import { achievementScenarios } from './learner-record-achievement.spec-helper';
import { certificateScenarios } from './learner-record-certificate.spec-helper';
import { membershipScenarios } from './learner-record-membership.spec-helper';
import {
  learnerRecordKit,
  newWorld,
  type LearnerWorld,
} from './learner-record-world.spec-helper';

jest.setTimeout(240_000);

let db: ReleaseAuthorityDb;

beforeAll(async () => {
  const root = resolve(__dirname, '../../../..');
  process.env.MIGRATIONS_DIR = resolve(root, 'supabase/migrations');
  process.env.PGLITE_REPLAY_MODULE = resolve(
    root,
    'scripts/lib/pglite-whole-chain-replay.mjs',
  );
  db = await startReleaseAuthorityDb('boot-sign-in');
});
afterAll(async () => db?.stop());

async function seed(): Promise<LearnerWorld> {
  const world = newWorld();
  const { prisma } = db;
  for (const id of [world.tenant, world.otherTenant]) {
    await prisma.tenants.create({
      data: { id, name: 'T', type: 'school', slug: id, country_code: 'KE' },
    });
  }
  for (const id of [world.school, world.siblingSchool]) {
    // A school leaf needs its one profile in the same transaction.
    await prisma.$transaction(async (tx) => {
      await tx.organizations.create({
        data: { id, tenant_id: world.tenant, name: id, type: 'school' },
      });
      await tx.schools.create({
        data: { tenant_id: world.tenant, organization_id: id, name: id },
      });
    });
  }
  for (const id of [world.drafter, world.approver]) {
    await prisma.public_users.create({
      data: {
        id,
        tenant_id: world.tenant,
        email: `${id}@example.test`,
        first_name: 'Test',
        last_name: 'Staff',
      },
    });
  }
  for (const [id, organization_id] of [
    [world.learner, world.school],
    [world.siblingLearner, world.siblingSchool],
  ]) {
    await prisma.students.create({
      data: {
        id,
        tenant_id: world.tenant,
        organization_id,
        admission_number: id,
        first_name: 'Test',
        last_name: 'Learner',
      },
    });
  }
  return world;
}

const setup = async () => ({ prisma: db.prisma, world: await seed() });

describe('feature 03 J098 student achievement records on PostgreSQL', () => {
  achievementScenarios(setup);
});

describe('feature 03 J099 student certificate records on PostgreSQL', () => {
  certificateScenarios(setup);
});

describe('feature 03 J095 sports team membership records on PostgreSQL', () => {
  membershipScenarios(setup);
});

describe('LR-AC-5 learner record storage guards', () => {
  const TABLES = [
    'learner_record_versions',
    'learner_record_publications',
    'learner_achievement_details',
    'learner_certificate_details',
    'learner_team_membership_details',
  ];

  // The refusal is caught in the database: a statement error sent over the
  // PGlite socket can close the test connection.
  const refusalOf = async (sql: string) =>
    (
      await db.prisma.$queryRawUnsafe<Array<{ refusal: string }>>(
        'SELECT public.refusal_of($1) AS refusal',
        sql,
      )
    )[0].refusal;

  beforeAll(async () => {
    await db.prisma
      .$executeRawUnsafe(`CREATE OR REPLACE FUNCTION public.refusal_of(stmt text)
      RETURNS text LANGUAGE plpgsql AS $probe$
      BEGIN EXECUTE stmt; RETURN 'accepted';
      EXCEPTION WHEN OTHERS THEN RETURN SQLERRM; END $probe$`);
  });

  /** One published achievement, so the first three tables hold rows. */
  async function published() {
    const world = await seed();
    const kit = learnerRecordKit(db.prisma, world, 'student-achievement');
    const draft = (title: string, record_id?: string) =>
      kit.records.draft(world.tenant, kit.drafter, 'student-achievement', {
        intent_id: randomUUID(),
        student_id: world.learner,
        ...(record_id ? { record_id, base_version: 1, reason: 'Fix' } : {}),
        achievement: {
          achievement_type: 'academic',
          title,
          achievement_date: '2026-03-01',
        },
      });
    const first = await draft('One');
    return { ...kit, world, draft, first };
  }

  it('indexes each school-owned table by tenant, then school', async () => {
    const rows = await db.prisma.$queryRawUnsafe<
      Array<{ table_name: string; leading: string }>
    >(
      `SELECT c.relname::text AS table_name,
         (SELECT string_agg(a.attname, ',' ORDER BY k.ord)
            FROM unnest(i.indkey::int2[]) WITH ORDINALITY AS k(attnum, ord)
            JOIN pg_attribute a
              ON a.attrelid = i.indrelid AND a.attnum = k.attnum
           WHERE k.ord <= 2) AS leading
       FROM pg_index i
       JOIN pg_class c ON c.oid = i.indrelid
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public'`,
    );
    const unindexed = TABLES.filter(
      (table) =>
        !rows.some(
          (row) =>
            row.table_name === table &&
            row.leading === 'tenant_id,organization_id',
        ),
    );
    expect(unindexed).toEqual([]);
  });

  it('refuses UPDATE, DELETE and TRUNCATE, and grants client roles nothing', async () => {
    const t = await published();
    await t.publish(t.first.version_id);
    const team = await db.prisma.sports_teams.create({
      data: { tenant_id: t.world.tenant, name: 'XI', sport: 'football' },
    });
    for (const [family, content] of [
      [
        'student-certificate',
        { certificate: { certificate_type: 'leaving', title: 'C' } },
      ],
      ['sports-team-membership', { membership: { team_id: team.id } }],
    ] as const) {
      const kit = learnerRecordKit(db.prisma, t.world, family);
      await kit.records.draft(t.world.tenant, kit.drafter, family, {
        intent_id: randomUUID(),
        student_id: t.world.learner,
        ...content,
      });
    }
    for (const table of TABLES) {
      for (const sql of [
        `UPDATE ${table} SET tenant_id = tenant_id`,
        `DELETE FROM ${table}`,
        `TRUNCATE ${table} CASCADE`,
      ]) {
        expect({ sql, refusal: await refusalOf(sql) }).toEqual({
          sql,
          refusal: 'LEARNER_RECORD.APPEND_ONLY',
        });
      }
      const facts = await db.prisma.$queryRawUnsafe<
        Array<Record<string, boolean>>
      >(
        `SELECT relrowsecurity AS rls,
           has_table_privilege('anon', '${table}', 'SELECT') AS anon_read,
           has_table_privilege('authenticated', '${table}', 'INSERT') AS auth_write,
           has_table_privilege('service_role', '${table}', 'UPDATE') AS service_update,
           has_table_privilege('service_role', '${table}', 'INSERT') AS service_insert
         FROM pg_class WHERE oid = 'public.${table}'::regclass`,
      );
      expect(facts).toEqual([
        {
          rls: true,
          anon_read: false,
          auth_write: false,
          service_update: false,
          service_insert: true,
        },
      ]);
    }
  });

  it('refuses a self publication, an older version and a foreign school at the database', async () => {
    const t = await published();
    const publication = (by: string, versionId: string) =>
      refusalOf(
        `INSERT INTO learner_record_publications
           (tenant_id, organization_id, version_id, published_by, intent_id, intent_digest)
         VALUES ('${t.world.tenant}', '${t.world.school}', '${versionId}', '${by}',
           '${randomUUID()}', repeat('a', 64))`,
      );
    await expect(publication(t.drafter, t.first.version_id)).resolves.toBe(
      'LEARNER_RECORD.PUBLISH.SELF',
    );
    const second = await t.draft('Two', t.first.record_id);
    await t.publish(second.version_id);
    await expect(publication(t.approver, t.first.version_id)).resolves.toBe(
      'LEARNER_RECORD.VERSION.STALE',
    );
    await expect(
      refusalOf(
        `INSERT INTO learner_record_versions
           (tenant_id, organization_id, family, record_id, student_id,
            record_version, action, drafted_by, intent_id, intent_digest)
         VALUES ('${t.world.tenant}', '${t.world.school}', 'student-achievement',
           '${randomUUID()}', '${t.world.siblingLearner}', 1, 'SET', '${t.drafter}',
           '${randomUUID()}', repeat('a', 64))`,
      ),
    ).resolves.toBe('LEARNER_RECORD.SCOPE.MISMATCH');
  });
});
