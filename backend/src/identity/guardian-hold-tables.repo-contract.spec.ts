import {
  startLifecycleDatabase,
  type LifecycleDatabase,
} from '../locale-policy/locale-policy-pglite.spec-helper';
import { GUARDIAN_HOLD_TABLES } from './guardian-hold-tables';

/**
 * Feature 21 P3-34: every table that names a person and a learner is either
 * reached by the guardian hold or named with the reason it is not.
 */
const PERSON =
  /guardian|parent_id|recipient_user|recipient_ref|party_id|payer|pickup|person_ref|collector|authori[sz]ed_person/;
const LEARNER = /^(student|learner)_(id|ref)$/;

describe('guardian hold table list', () => {
  let db: LifecycleDatabase;
  const found = async () => {
    const columns = await db.prisma.$queryRawUnsafe<{ t: string; c: string }[]>(
      `SELECT c.table_name::text AS t, c.column_name::text AS c
       FROM information_schema.columns c JOIN information_schema.tables i
         ON i.table_schema=c.table_schema AND i.table_name=c.table_name AND i.table_type='BASE TABLE'
       WHERE c.table_schema='public'`,
    );
    const names = new Map<string, string[]>();
    for (const { t, c } of columns) names.set(t, [...(names.get(t) ?? []), c]);
    return [...names]
      .filter(
        ([, cols]) =>
          cols.some((c) => PERSON.test(c)) &&
          cols.some((c) => LEARNER.test(c) || c.startsWith('guardian_')),
      )
      .map(([t]) => t)
      .sort();
  };

  beforeAll(async () => {
    db = await startLifecycleDatabase();
  }, 600_000);
  afterAll(async () => {
    await db?.stop();
  });

  it('decides every table that names a person and a learner', async () => {
    expect(await found()).toEqual(Object.keys(GUARDIAN_HOLD_TABLES).sort());
    for (const reason of Object.values(GUARDIAN_HOLD_TABLES))
      expect(reason).toMatch(/^(reached|not reached): \S/);
  });

  it('AC2 every writer crosses an enabled database trigger calling the person bar', async () => {
    const tables = await db.prisma.$queryRawUnsafe<{ name: string }[]>(`
      SELECT DISTINCT r.relname::text AS name FROM pg_catalog.pg_trigger t
      JOIN pg_catalog.pg_class r ON r.oid=t.tgrelid
      JOIN pg_catalog.pg_proc p ON p.oid=t.tgfoid
      WHERE r.relnamespace='public'::regnamespace AND t.tgenabled IN ('O','A')
        AND p.prosrc LIKE '%public.bp_guardian_barred(%'
        AND (t.tgtype & 16)<>0 AND ((t.tgtype & 4)<>0 OR r.relname IN ('guardians','users','profiles'))
      ORDER BY name`);
    expect(tables.map((r) => r.name)).toEqual(
      expect.arrayContaining([
        'student_guardians',
        'parent_student_links',
        'learner_relationships',
        'guardians',
        'profiles',
        'users',
        'boarding_recipient_authorizations',
        'transport_handover_authorities',
      ]),
    );
  });

  it('turns red for a new table without a decision', async () => {
    await db.prisma.$executeRawUnsafe(
      `CREATE TABLE public.zz_pickup_list (student_id uuid, pickup_person text)`,
    );
    expect(await found()).toContain('zz_pickup_list');
    expect(Object.keys(GUARDIAN_HOLD_TABLES)).not.toContain('zz_pickup_list');
  });
});
