/**
 * feature-62 SR-AC2..SR-AC6 on the migrated database: the whole committed
 * migration chain in PGlite, the real Prisma client and the real service.
 */
import { departmentMembershipScenarios } from './department-membership.scenario.spec-helper';
import { startSchoolRecordDb } from './school-record-pglite.spec-helper';
import { W, seedWorld } from './school-record-world.spec-helper';

jest.setTimeout(240_000);

describe('feature-62 governed department membership (migrated database)', () => {
  let db: Awaited<ReturnType<typeof startSchoolRecordDb>>;
  const refused = async (sql: string) => (await db.probe(sql)).error ?? '';

  beforeAll(async () => {
    db = await startSchoolRecordDb();
    await db.prisma.$executeRawUnsafe(
      "SET session_replication_role = 'replica'",
    );
    await seedWorld(db.prisma);
    await db.prisma.$executeRawUnsafe(
      "SET session_replication_role = 'origin'",
    );
  });
  afterAll(() => db?.stop());

  departmentMembershipScenarios(() => db.prisma);

  it('SR-AC6 the migration replays, with row security on and client roles granted nothing', async () => {
    expect(db.failures.filter((f) => f.file.includes('nb_staffing'))).toEqual(
      [],
    );
    for (const table of [
      'school_record_versions',
      'school_record_publications',
    ]) {
      const state = await db.probe(
        `SELECT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.${table}'::regclass) AS rls,
           has_table_privilege('anon', 'public.${table}', 'SELECT, INSERT, UPDATE, DELETE') AS anon,
           has_table_privilege('authenticated', 'public.${table}', 'SELECT, INSERT, UPDATE, DELETE') AS authenticated,
           has_table_privilege('service_role', 'public.${table}', 'UPDATE, DELETE') AS service_rewrite`,
      );
      expect(state.rows).toEqual([
        {
          rls: true,
          anon: false,
          authenticated: false,
          service_rewrite: false,
        },
      ]);
    }
  });

  it('SR-AC2 the database refuses UPDATE, DELETE and TRUNCATE of versions and publications', async () => {
    for (const statement of [
      'UPDATE public.school_record_versions SET reason = reason',
      'DELETE FROM public.school_record_versions',
      'TRUNCATE public.school_record_versions CASCADE',
      'UPDATE public.school_record_publications SET intent_id = intent_id',
      'DELETE FROM public.school_record_publications',
      'TRUNCATE public.school_record_publications',
    ]) {
      expect(await refused(statement)).toContain('SCHOOL_RECORD.APPEND_ONLY');
    }
  });

  it('SR-AC6 the database refuses a version without the fields of its family or with an upper-case key', async () => {
    const insert = (family: string, key: string) =>
      refused(`INSERT INTO public.school_record_versions
        (tenant_id, organization_id, family, record_key, version_no, effective_from, reason,
         drafted_by, intent_id, intent_digest)
        VALUES ('${W.tenant}', '${W.schoolA}', '${family}', '${key}', 1, now(), 'probe',
         '${W.drafterUser}', gen_random_uuid(), 'x')`);
    for (const family of [
      'staff_department',
      'staff_subject_assignment',
      'developmental_milestone',
    ]) {
      expect(await insert(family, `bare-${family}`)).toContain(
        'school_record_versions_fields_check',
      );
    }
    expect(await insert('staff_department', 'UPPER')).toContain('check');
  });

  it('SR-AC2 the database itself refuses a self-published or self-assigned version', async () => {
    const insert = (id: string, subject: string) =>
      `INSERT INTO public.school_record_versions
        (id, tenant_id, organization_id, family, record_key, version_no, staff_id, department_id,
         subject_user_id, effective_from, reason, drafted_by, intent_id, intent_digest)
        VALUES ('${id}', '${W.tenant}', '${W.schoolA}', 'staff_department', 'probe-${id}', 1,
         '${W.member}', '${W.deptA}', '${subject}', now(), 'probe', '${W.drafterUser}', '${id}', 'x')`;
    const version = '20000000-0000-4000-8000-000000000001';
    expect(
      await refused(
        insert('20000000-0000-4000-8000-000000000002', W.drafterUser),
      ),
    ).toContain('school_record_versions_self_check');
    expect(await refused(insert(version, W.memberUser))).toBe('');
    for (const publisher of [W.drafterUser, W.memberUser]) {
      expect(
        await refused(`INSERT INTO public.school_record_publications
          (version_id, tenant_id, organization_id, published_by, intent_id)
          VALUES ('${version}', '${W.tenant}', '${W.schoolA}', '${publisher}', '${version}')`),
      ).toContain('SCHOOL_RECORD.SELF_PUBLISH');
    }
  });
});
