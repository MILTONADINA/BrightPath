/**
 * TEST support: the subject assignment scenarios of feature-62 SR-001..007,
 * run on the in-memory fake (unit spec) and on the migrated database.
 */
import {
  Drafters,
  NamedApprovers,
  W,
  actor,
  approver,
  drafter,
  uuid,
} from '../../departments/school-records/school-record-world.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { governedStaffCourses } from '../hod-staff-courses.helper';
import { governedSubjectStaffIds } from './subject-assignment.readers';
import { SubjectAssignmentService } from './subject-assignment.service';

let intent = 100;
const next = () => uuid(8000 + intent++);

export function subjectAssignmentScenarios(db: () => PrismaService) {
  const family = 'staff_subject_assignment' as const;
  const approvers = new NamedApprovers()
    .name(W.schoolA, family, W.approverUser)
    .name(W.schoolA, family, W.drafterUser)
    .name(W.schoolA, family, W.memberUser)
    .name(W.schoolB, family, W.approverUser);
  const drafters = new Drafters({
    [`${W.tenant}|${W.drafterUser}`]: [W.schoolA],
    [`${W.tenant}|${W.drafterBUser}`]: [W.schoolB],
    [`${W.tenant}|${W.memberUser}`]: [W.schoolA],
  });
  const service = () => new SubjectAssignmentService(db(), approvers, drafters);
  const input = (over: Record<string, unknown> = {}) => ({
    school_id: W.schoolA,
    intent_id: next(),
    effective_from: '2026-01-01T00:00:00.000Z',
    reason: 'Teaching allocation',
    staff_id: W.member,
    subject_id: W.subject,
    ...over,
  });
  const publish = (id: string, who = approver, school: string = W.schoolA) =>
    service().publish(who, id, { school_id: school, intent_id: next() });
  const courses = async () =>
    (await governedStaffCourses(db(), W.tenant, [W.member, W.drafter])).map(
      (c) => c.subjects.name,
    );
  const departmentTeachers = () =>
    governedSubjectStaffIds(db(), W.tenant, W.deptA);
  const refusal = (code: string) => ({
    response: { code: `SCHOOL_RECORD.${code}` },
  });

  it('SR-AC3 gives readers nothing new while only a draft exists', async () => {
    await service().draft(drafter, input());
    expect(await courses()).toEqual([]);
    expect(await departmentTeachers()).toEqual([]);
  });

  it('SR-AC2 SR-AC3 publishes an assignment the readers use, not a newer draft or a future end', async () => {
    const first = await service().draft(drafter, input({ class_id: W.classA }));
    await publish(first.id);
    await service().draft(drafter, input({ class_id: W.classA, ends: true }));
    const later = await service().draft(
      drafter,
      input({
        class_id: W.classA,
        ends: true,
        effective_from: '2099-01-01T00:00:00.000Z',
      }),
    );
    await publish(later.id);
    expect(await courses()).toEqual(['Mathematics']);
    expect(await departmentTeachers()).toEqual([W.member]);
  });

  it('SR-AC3 ends an assignment by a new version', async () => {
    const end = await service().draft(
      drafter,
      input({ class_id: W.classA, ends: true }),
    );
    await publish(end.id);
    expect(await courses()).toEqual([]);
    expect(await departmentTeachers()).toEqual([]);
  });

  it('SR-AC2 refuses self-assignment, self-publication and an unnamed publisher', async () => {
    await expect(
      service().draft(actor(W.memberUser), input()),
    ).rejects.toMatchObject(refusal('SELF_ASSIGNMENT'));
    const draft = await service().draft(drafter, input());
    for (const who of [drafter, actor(W.memberUser)]) {
      await expect(publish(draft.id, who)).rejects.toMatchObject(
        refusal('SELF_PUBLISH'),
      );
    }
    await expect(publish(draft.id, actor(uuid(99)))).rejects.toMatchObject(
      refusal('APPROVER_NOT_NAMED'),
    );
  });

  it('SR-AC2 keeps the existing unversioned assignment as it is', async () => {
    await expect(
      service().draft(drafter, input({ subject_id: W.subjectLegacy })),
    ).rejects.toMatchObject(refusal('EXISTING_ROW_UNRECONCILED'));
  });

  it('SR-AC4 another school or tenant reads and writes nothing', async () => {
    for (const foreign of [
      { staff_id: W.drafterB },
      { staff_id: W.other },
      { class_id: W.classB },
      { subject_id: uuid(98) },
      { academic_year_id: uuid(97) },
    ]) {
      await expect(
        service().draft(drafter, input(foreign)),
      ).rejects.toMatchObject(refusal('NOT_FOUND'));
    }
    const draft = await service().draft(
      drafter,
      input({ academic_year_id: W.year }),
    );
    await expect(publish(draft.id, approver, W.schoolB)).rejects.toMatchObject(
      refusal('NOT_FOUND'),
    );
    await publish(draft.id);
    expect(await courses()).toEqual(['Mathematics']);
    expect(await governedStaffCourses(db(), W.otherTenant, [W.member])).toEqual(
      [],
    );
    expect(await governedSubjectStaffIds(db(), W.otherTenant, W.deptA)).toEqual(
      [],
    );
    const atB = await service().list(actor(W.drafterBUser), {
      school_id: W.schoolB,
    });
    expect(atB.data).toEqual([]);
  });
}
