/**
 * TEST support: the department membership scenarios of feature-62 SR-001..007,
 * run on the in-memory fake (unit spec, for coverage) and on the migrated
 * database (repo-contract test).
 */
import type { PrismaService } from '../../prisma/prisma.service';
import { GovernedDepartmentsService } from './governed-departments.service';
import { assertDelegateDepartmentMembership } from '../../hod/hod-delegate-membership.helper';
import { DepartmentMembershipService } from './department-membership.service';
import {
  Drafters,
  NamedApprovers,
  W,
  actor,
  approver,
  drafter,
  uuid,
} from './school-record-world.spec-helper';

let intent = 100;
const next = () => uuid(9000 + intent++);

export function departmentMembershipScenarios(db: () => PrismaService) {
  const approvers = new NamedApprovers()
    .name(W.schoolA, 'staff_department', W.approverUser)
    .name(W.schoolA, 'staff_department', W.drafterUser)
    .name(W.schoolA, 'staff_department', W.memberUser)
    .name(W.schoolB, 'staff_department', W.approverUser);
  const drafters = new Drafters({
    [`${W.tenant}|${W.drafterUser}`]: [W.schoolA],
    [`${W.tenant}|${W.drafterBUser}`]: [W.schoolB],
    [`${W.tenant}|${W.memberUser}`]: [W.schoolA],
    [`${W.tenant}|${W.approverUser}`]: [W.schoolA],
    [`${W.otherTenant}|${W.otherUser}`]: [W.otherSchool],
  });
  const service = () =>
    new DepartmentMembershipService(db(), approvers, drafters);
  const input = (over: Record<string, unknown> = {}) => ({
    school_id: W.schoolA,
    intent_id: next(),
    effective_from: '2026-01-01T00:00:00.000Z',
    reason: 'Timetable for the year',
    staff_id: W.member,
    department_id: W.deptA,
    ...over,
  });
  const publish = (id: string, who = approver, school: string = W.schoolA) =>
    service().publish(who, id, { school_id: school, intent_id: next() });
  const scope = { tenantId: W.tenant, organizationIds: [W.schoolA] };
  const departments = () => new GovernedDepartmentsService(db());
  const staffCount = async () =>
    (await departments().getStats(W.deptA, scope)).staffCount;
  const members = async () => {
    const found = await departments().findOne(W.deptA, scope);
    // The migrated database includes the (empty) relation; the fake omits it.
    return found.staff_departments ?? [];
  };
  const delegate = () =>
    assertDelegateDepartmentMembership(db(), W.tenant, W.memberUser, {
      id: W.deptA,
      name: 'Department A',
      organization_id: W.schoolA,
    });
  const refusal = (code: string) => ({
    response: { code: `SCHOOL_RECORD.${code}` },
  });

  it('SR-AC3 behaves as before while nothing is in force, drafts included', async () => {
    await service().draft(drafter, input({ role_in_dept: 'draft only' }));
    expect(await members()).toEqual([]);
    expect(await staffCount()).toBe(0);
    await expect(delegate()).rejects.toThrow('Delegate must be active staff');
  });

  it('SR-AC2 SR-AC3 publishes a version every reader then uses, ignoring newer drafts and future versions', async () => {
    const first = await service().draft(
      drafter,
      input({ role_in_dept: 'member' }),
    );
    const published = await publish(first.id);
    expect(published.published_by).toBe(W.approverUser);
    await service().draft(drafter, input({ role_in_dept: 'unpublished' }));
    const later = await service().draft(
      drafter,
      input({
        role_in_dept: 'from 2099',
        effective_from: '2099-01-01T00:00:00.000Z',
      }),
    );
    await publish(later.id);

    expect(await members()).toEqual([
      expect.objectContaining({
        tenant_id: W.tenant,
        staff_id: W.member,
        role_in_dept: 'member',
        left_at: null,
      }),
    ]);
    expect(await staffCount()).toBe(1);
    await expect(delegate()).resolves.toBeUndefined();
    await expect(departments().remove(W.deptA, scope)).rejects.toThrow(
      '1 active governed staff membership(s)',
    );
  });

  it('SR-AC2 refuses a version older than a published one', async () => {
    const older = await service().draft(drafter, input({ reason: 'older' }));
    const newer = await service().draft(drafter, input({ reason: 'newer' }));
    await publish(newer.id);
    await expect(publish(older.id)).rejects.toMatchObject(
      refusal('STALE_VERSION'),
    );
  });

  it('SR-AC3 an ending version removes the membership from every reader', async () => {
    const end = await service().draft(drafter, input({ ends: true }));
    await publish(end.id);
    expect(await members()).toEqual([]);
    expect(await staffCount()).toBe(0);
    await expect(delegate()).rejects.toThrow('Delegate must be active staff');
  });

  it('SR-AC2 refuses the drafter, the member and an unnamed person as publisher', async () => {
    const draft = await service().draft(drafter, input());
    await expect(publish(draft.id, drafter)).rejects.toMatchObject(
      refusal('SELF_PUBLISH'),
    );
    await expect(publish(draft.id, actor(W.memberUser))).rejects.toMatchObject(
      refusal('SELF_PUBLISH'),
    );
    await expect(publish(draft.id, actor(uuid(99)))).rejects.toMatchObject({
      response: {
        code: 'SCHOOL_RECORD.APPROVER_NOT_NAMED',
        details: { prompt: 'INVITE_AND_NAME_APPROVER' },
      },
    });
  });

  it('SR-AC2 refuses a draft without the capability, without a school staff record or about oneself', async () => {
    await expect(
      service().draft(actor(uuid(99)), input()),
    ).rejects.toMatchObject(refusal('DRAFT_NOT_ALLOWED'));
    await expect(service().draft(approver, input())).rejects.toMatchObject(
      refusal('NOT_SCHOOL_STAFF'),
    );
    await expect(
      service().draft(actor(W.memberUser), input()),
    ).rejects.toMatchObject(refusal('SELF_ASSIGNMENT'));
  });

  it('SR-AC2 refuses a key that an existing unversioned row already holds', async () => {
    await expect(
      service().draft(drafter, input({ department_id: W.deptLegacy })),
    ).rejects.toMatchObject(refusal('EXISTING_ROW_UNRECONCILED'));
  });

  it('SR-AC7 upper-case ids name the same series, and still block the delete', async () => {
    const lower = await service().draft(drafter, input());
    const upper = await service().draft(
      drafter,
      input({
        staff_id: W.member.toUpperCase(),
        department_id: W.deptA.toUpperCase(),
      }),
    );
    expect(upper.record_key).toBe(lower.record_key);
    expect(upper.version_no).toBe(lower.version_no + 1);
    await publish(upper.id.toUpperCase());
    await expect(
      departments().remove(W.deptA.toUpperCase(), scope),
    ).rejects.toThrow('1 active governed staff membership(s)');
    const end = await service().draft(drafter, input({ ends: true }));
    await publish(end.id);
    expect(await members()).toEqual([]);
  });

  it('SR-AC4 another school or tenant reads and writes nothing', async () => {
    for (const foreign of [
      { staff_id: W.drafterB },
      { department_id: W.deptB },
      { staff_id: W.other },
    ]) {
      await expect(
        service().draft(drafter, input(foreign)),
      ).rejects.toMatchObject(refusal('NOT_FOUND'));
    }
    await expect(
      service().draft(drafter, input({ school_id: W.schoolB })),
    ).rejects.toMatchObject(refusal('DRAFT_NOT_ALLOWED'));
    const draft = await service().draft(drafter, input());
    await expect(publish(draft.id, approver, W.schoolB)).rejects.toMatchObject(
      refusal('NOT_FOUND'),
    );
    await expect(
      service().publish(actor(W.approverUser, W.otherTenant), draft.id, {
        school_id: W.schoolA,
        intent_id: next(),
      }),
    ).rejects.toMatchObject(refusal('NOT_FOUND'));
    const atB = await service().list(actor(W.drafterBUser), {
      school_id: W.schoolB,
    });
    expect(atB.data).toEqual([]);
    await expect(
      service().list(actor(uuid(99), W.otherTenant), { school_id: W.schoolA }),
    ).rejects.toMatchObject(refusal('READ_NOT_ALLOWED'));
    const atOtherSchool = await departments().findOne(W.deptB, {
      tenantId: W.tenant,
      organizationIds: [W.schoolB],
    });
    expect(atOtherSchool.staff_departments ?? []).toEqual([]);
  });

  it('SR-AC5 applies a replayed draft and publication once and refuses a reused intent', async () => {
    const body = input({ reason: 'replay' });
    const first = await service().draft(drafter, body);
    expect((await service().draft(drafter, body)).id).toBe(first.id);
    await expect(
      service().draft(drafter, { ...body, reason: 'changed' }),
    ).rejects.toMatchObject(refusal('INTENT_REUSED'));
    const request = { school_id: W.schoolA, intent_id: next() };
    const once = await service().publish(approver, first.id, request);
    expect(await service().publish(approver, first.id, request)).toEqual(once);
    await expect(publish(first.id)).rejects.toMatchObject(
      refusal('ALREADY_PUBLISHED'),
    );
    const second = await service().draft(drafter, input({ reason: 'again' }));
    await expect(
      service().publish(approver, second.id, request),
    ).rejects.toMatchObject(refusal('INTENT_REUSED'));
  });

  it('SR-AC5 pages the version history at most 100 at a time', async () => {
    const all = await service().list(drafter, {
      school_id: W.schoolA,
      limit: 500,
    });
    expect(all.meta.limit).toBe(100);
    const one = await service().list(approver, {
      school_id: W.schoolA,
      limit: 1,
    });
    expect(one.data).toHaveLength(1);
    const two = await service().list(approver, {
      school_id: W.schoolA,
      limit: 1,
      cursor: one.meta.nextCursor ?? undefined,
    });
    expect(two.data[0].id).not.toBe(one.data[0].id);
    await expect(
      service().list(actor(uuid(99)), { school_id: W.schoolA }),
    ).rejects.toMatchObject(refusal('READ_NOT_ALLOWED'));
  });
}
