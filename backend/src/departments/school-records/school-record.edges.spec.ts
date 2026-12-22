/** feature-62 SR-003, SR-004, SR-007: the edges of the governed records. */
import { completeStaffCourses } from '../../hod/hod-staff-courses.helper';
import { createDepartmentAnnouncement } from '../../hod/hod-announcement-write.helper';
import { DepartmentsService } from '../departments.service';
import { withGovernedMembers } from './department-members-view.helper';
import { DepartmentMembershipService } from './department-membership.service';
import { GovernedDepartmentsService } from './governed-departments.service';
import { fakeDb } from './school-record-fake-db.spec-helper';
import {
  Drafters,
  NamedApprovers,
  W,
  approver,
  drafter,
  seedWorld,
  uuid,
} from './school-record-world.spec-helper';

describe('governed school records: edges', () => {
  const db = fakeDb();
  const service = new DepartmentMembershipService(
    db.prisma,
    new NamedApprovers().name(W.schoolA, 'staff_department', W.approverUser),
    new Drafters({ [`${W.tenant}|${W.drafterUser}`]: [W.schoolA] }),
  );
  const body = (n: number) => ({
    school_id: W.schoolA,
    intent_id: uuid(n),
    effective_from: '2026-01-01T00:00:00.000Z',
    reason: 'edge',
    staff_id: W.member,
    department_id: W.deptA,
  });
  const scope = { tenantId: W.tenant, organizationIds: [W.schoolA] };

  beforeAll(() => seedWorld(db.prisma));
  afterEach(() => jest.restoreAllMocks());

  it('SR-AC5 the same draft sent twice at once is applied once', async () => {
    const [first, second] = await Promise.all([
      service.draft(drafter, body(700)),
      service.draft(drafter, body(700)),
    ]);
    expect(second.id).toBe(first.id);
    await service.publish(approver, first.id, {
      school_id: W.schoolA,
      intent_id: uuid(701),
    });
  });

  it('SR-AC5 a failure other than a duplicate is not swallowed', async () => {
    jest
      .spyOn(db.prisma.school_record_versions, 'create')
      .mockRejectedValueOnce(new Error('database unavailable'));
    await expect(service.draft(drafter, body(702))).rejects.toThrow(
      'database unavailable',
    );
  });

  it('SR-AC3 a department with no school leaf is answered as before', async () => {
    const department = { id: W.deptA, organization_id: null };
    await expect(
      withGovernedMembers(db.prisma, department, scope),
    ).resolves.toBe(department);
  });

  it('SR-AC3 a department with nothing governed is deleted as before', async () => {
    const removed = jest
      .spyOn(DepartmentsService.prototype, 'remove')
      .mockResolvedValue({ count: 1 });
    await new GovernedDepartmentsService(db.prisma).remove(W.deptLegacy, scope);
    expect(removed).toHaveBeenCalledWith(W.deptLegacy, scope);
  });

  it('SR-AC3 the department announcement reaches the governed member', async () => {
    jest
      .spyOn(db.prisma.announcements, 'create')
      .mockResolvedValue({ id: uuid(703) } as never);
    await createDepartmentAnnouncement(
      db.prisma,
      {
        tenantId: W.tenant,
        departmentId: W.deptA,
        authorId: W.drafterUser,
        title: 'Notice',
        content: 'Synthetic',
        targetAudience: 'staff',
      },
      {
        userId: W.drafterUser,
        roles: ['admin'],
        roleRows: [{ role: 'admin', organization_id: null }],
      },
    );
    expect(db.sql.at(-1)?.values).toContain(W.member);
  });

  it('SR-AC3 asks for no course when there is no staff member', async () => {
    await expect(
      completeStaffCourses(db.prisma, W.tenant, []),
    ).resolves.toEqual([]);
  });
});
