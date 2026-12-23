/**
 * feature-62 SR-004 and SR-005 for the recipient directory, on the migrated
 * database: a published subject assignment counts, an old row still counts,
 * and nothing else does.
 */
import { startSchoolRecordDb } from '../departments/school-records/school-record-pglite.spec-helper';
import { W } from '../departments/school-records/school-record-world.spec-helper';
import { listRelationshipConversationRecipients } from './conversation-recipient-directory.helper';
import {
  HOD_USER,
  cases,
  seedMessageReaders,
  type CaseName,
} from './conversation-recipient-directory.governed.spec-helper';

jest.setTimeout(240_000);

describe('relationship recipient directory and governed subject assignments', () => {
  let db: Awaited<ReturnType<typeof startSchoolRecordDb>>;

  beforeAll(async () => {
    db = await startSchoolRecordDb();
    await seedMessageReaders(db.prisma);
  });
  afterAll(() => db?.stop());

  const recipients = async (userId: string, tenantId: string = W.tenant) =>
    (
      await listRelationshipConversationRecipients(db.prisma, tenantId, userId)
    ).map((recipient) => recipient.id);

  const IGNORED: CaseName[] = [
    'ended',
    'notYetInForce',
    'draft',
    'otherSchoolRecord',
    'otherTenantRecord',
  ];

  it('offers a guardian the teacher of a published assignment or an old row, and no other', async () => {
    await expect(recipients(cases.governed.guardian)).resolves.toEqual([
      cases.governed.teacher,
    ]);
    await expect(recipients(cases.legacy.guardian)).resolves.toEqual([
      cases.legacy.teacher,
    ]);
    for (const name of IGNORED) {
      expect({ name, found: await recipients(cases[name].guardian) }).toEqual({
        name,
        found: [],
      });
    }
    await expect(
      recipients(cases.governed.guardian, W.otherTenant),
    ).resolves.toEqual([]);
  });

  it('offers a teacher the guardians of a published assignment or an old row, and no other', async () => {
    await expect(recipients(cases.governed.teacher)).resolves.toEqual([
      cases.governed.guardian,
    ]);
    await expect(recipients(cases.legacy.teacher)).resolves.toEqual([
      cases.legacy.guardian,
    ]);
    for (const name of IGNORED) {
      expect({ name, found: await recipients(cases[name].teacher) }).toEqual({
        name,
        found: [],
      });
    }
    await expect(
      recipients(cases.governed.teacher, W.otherTenant),
    ).resolves.toEqual([]);
  });

  it('offers the head of department the guardians of both, and of no other', async () => {
    await expect(recipients(HOD_USER)).resolves.toEqual([
      cases.governed.guardian,
      cases.legacy.guardian,
    ]);
    await expect(recipients(HOD_USER, W.otherTenant)).resolves.toEqual([]);
  });

  // The readers above are application queries. A database object that read an
  // old table would miss governed records and would need its own migration.
  it('finds no database function or view in the migrated schema that reads an old membership or assignment table', async () => {
    const readers = async () =>
      (
        await db.probe(`
          SELECT proname AS name FROM pg_proc
           WHERE pronamespace = 'public'::regnamespace
             AND pg_get_functiondef(oid) ~ 'staff_(departments|subject_assignments)'
             AND prokind = 'f'
          UNION ALL
          SELECT viewname FROM pg_views
           WHERE schemaname = 'public'
             AND definition ~ 'staff_(departments|subject_assignments)'
          UNION ALL
          SELECT matviewname FROM pg_matviews
           WHERE schemaname = 'public'
             AND definition ~ 'staff_(departments|subject_assignments)'`)
      ).rows;
    await expect(readers()).resolves.toEqual([]);
    // Planted case: the search does see such a reader.
    await db.probe(`CREATE FUNCTION public.planted_old_reader() RETURNS bigint
      LANGUAGE sql AS 'SELECT count(*) FROM public.staff_subject_assignments'`);
    await expect(readers()).resolves.toEqual([{ name: 'planted_old_reader' }]);
    await db.probe('DROP FUNCTION public.planted_old_reader()');
  });
});
