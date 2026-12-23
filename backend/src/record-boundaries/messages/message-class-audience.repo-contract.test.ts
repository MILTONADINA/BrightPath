/**
 * feature-62 SR-004 and SR-005 for the class audience sender check, on the
 * migrated database: a published subject assignment counts, an old row still
 * counts, and nothing else does.
 */
import { startSchoolRecordDb } from '../../departments/school-records/school-record-pglite.spec-helper';
import { W } from '../../departments/school-records/school-record-world.spec-helper';
import {
  HOD_USER,
  cases,
  seedMessageReaders,
  type CaseName,
} from '../../messages/conversation-recipient-directory.governed.spec-helper';
import { isSenderAssignedToClass } from './message-class-audience.helper';

jest.setTimeout(240_000);

describe('class message sender and governed subject assignments', () => {
  let db: Awaited<ReturnType<typeof startSchoolRecordDb>>;

  beforeAll(async () => {
    db = await startSchoolRecordDb();
    await seedMessageReaders(db.prisma);
  });
  afterAll(() => db?.stop());

  const assigned = (
    name: CaseName,
    scope: { tenantId?: string; organizationId?: string } = {},
  ) =>
    isSenderAssignedToClass(
      db.prisma,
      {
        tenantId: scope.tenantId ?? W.tenant,
        organizationId: scope.organizationId ?? W.schoolA,
        classId: cases[name].classId,
      },
      cases[name].teacher,
    );

  it('admits the sender of a published assignment or an old row, and no other', async () => {
    await expect(assigned('governed')).resolves.toBe(true);
    await expect(assigned('legacy')).resolves.toBe(true);
    for (const name of [
      'ended',
      'notYetInForce',
      'draft',
      'otherSchoolRecord',
      'otherTenantRecord',
    ] as const) {
      expect({ name, assigned: await assigned(name) }).toEqual({
        name,
        assigned: false,
      });
    }
    await expect(
      assigned('governed', { organizationId: W.schoolB }),
    ).resolves.toBe(false);
    await expect(
      assigned('governed', { tenantId: W.otherTenant }),
    ).resolves.toBe(false);
  });

  // Each refusal differs from the admitted sender in one thing only.
  it('refuses another staff member, another school and another class', async () => {
    const ask = (
      classId: string,
      senderId: string,
      organizationId: string = W.schoolA,
    ) =>
      isSenderAssignedToClass(
        db.prisma,
        { tenantId: W.tenant, organizationId, classId },
        senderId,
      );
    const { classId, teacher } = cases.governed;
    await expect(ask(classId, teacher)).resolves.toBe(true);
    await expect(ask(classId, cases.legacy.teacher)).resolves.toBe(false);
    await expect(ask(classId, HOD_USER)).resolves.toBe(false);
    await expect(ask(classId, teacher, W.schoolB)).resolves.toBe(false);
    await expect(ask(cases.draft.classId, teacher)).resolves.toBe(false);
  });
});
