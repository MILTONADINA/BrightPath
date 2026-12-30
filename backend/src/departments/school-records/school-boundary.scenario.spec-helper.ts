/**
 * TEST support: the school boundary of feature-62 SR-004 and SR-005, run on the
 * in-memory fake (unit spec) and on the migrated database. School B staff and
 * rows against school A requests.
 */
import { randomUUID } from 'node:crypto';
import { assertDelegateDepartmentMembership } from '../../hod/hod-delegate-membership.helper';
import { governedSubjectStaffIds } from '../../hod/subject-assignments/subject-assignment.readers';
import { SubjectAssignmentService } from '../../hod/subject-assignments/subject-assignment.service';
import { MilestoneDefinitionService } from '../../institution/services/milestone-definitions/milestone-definition.service';
import type { PrismaService } from '../../prisma/prisma.service';
import { governedMemberships } from './department-membership.readers';
import { DepartmentMembershipService } from './department-membership.service';
import {
  Drafters,
  NamedApprovers,
  W,
  drafter,
  uuid,
} from './school-record-world.spec-helper';
import type { SchoolRecordFamily } from './school-record.types';

let intent = 0;
const next = () => uuid(6000 + intent++);

export function schoolBoundaryScenarios(db: () => PrismaService) {
  const approvers = new NamedApprovers();
  const drafters = new Drafters({
    [`${W.tenant}|${W.drafterUser}`]: [W.schoolA],
  });
  const base = () => ({
    school_id: W.schoolA,
    intent_id: next(),
    effective_from: '2026-01-01T00:00:00.000Z',
    reason: 'synthetic',
  });
  const refusal = (code: string) => ({
    response: { code: `SCHOOL_RECORD.${code}` },
  });

  /** A published school A version naming this staff member. */
  async function publishedAtA(
    family: SchoolRecordFamily,
    staffId: string,
    userId: string,
    fields: { department_id: string } | { subject_id: string },
  ) {
    const version = await db().school_record_versions.create({
      data: {
        tenant_id: W.tenant,
        organization_id: W.schoolA,
        family,
        record_key: `${staffId}:${Object.values(fields)[0]}`,
        version_no: 1,
        staff_id: staffId,
        ...fields,
        subject_user_id: userId,
        effective_from: new Date('2026-01-05'),
        reason: 'synthetic',
        drafted_by: W.drafterUser,
        intent_id: randomUUID(),
        intent_digest: 'synthetic',
      },
    });
    await db().school_record_publications.create({
      data: {
        version_id: version.id,
        tenant_id: W.tenant,
        organization_id: W.schoolA,
        published_by: W.approverUser,
        intent_id: version.id,
      },
    });
  }

  it('SR-004 a member moved to another school holds no membership of this one', async () => {
    const delegate = (userId: string) =>
      assertDelegateDepartmentMembership(db(), W.tenant, userId, {
        id: W.deptA,
        name: 'Department A',
        organization_id: W.schoolA,
      });
    for (const [staffId, userId] of [
      [W.member, W.memberUser],
      // The end state of a transfer: the record stays, the staff row moved.
      [W.drafterB, W.drafterBUser],
    ]) {
      await publishedAtA('staff_department', staffId, userId, {
        department_id: W.deptA,
      });
    }
    await expect(delegate(W.memberUser)).resolves.toBeUndefined();
    await expect(delegate(W.drafterBUser)).rejects.toThrow(
      'Delegate must be active staff',
    );
    const held = await governedMemberships(db(), {
      tenantId: W.tenant,
      departmentId: W.deptA,
    });
    expect(held.map((m) => m.staff_id)).toEqual([W.member]);
  });

  it('SR-004 a member moved to another school holds no assignment of this one', async () => {
    for (const [staffId, userId] of [
      [W.member, W.memberUser],
      [W.drafterB, W.drafterBUser],
    ]) {
      await publishedAtA('staff_subject_assignment', staffId, userId, {
        subject_id: W.subject,
      });
    }
    await expect(
      governedSubjectStaffIds(db(), W.tenant, W.deptA),
    ).resolves.toEqual([W.member]);
  });

  it('SR-005 an old membership row of another school answers as an absent one', async () => {
    const service = new DepartmentMembershipService(db(), approvers, drafters);
    const draft = () =>
      service.draft(drafter, {
        ...base(),
        staff_id: W.drafterB,
        department_id: W.deptB,
      });
    await expect(draft()).rejects.toMatchObject(refusal('NOT_FOUND'));
    await db().staff_departments.create({
      data: {
        tenant_id: W.tenant,
        staff_id: W.drafterB,
        department_id: W.deptB,
      },
    });
    await expect(draft()).rejects.toMatchObject(refusal('NOT_FOUND'));
  });

  it('SR-005 an old assignment row of another school answers as an absent one', async () => {
    const service = new SubjectAssignmentService(db(), approvers, drafters);
    const draft = () =>
      service.draft(drafter, {
        ...base(),
        staff_id: W.drafterB,
        subject_id: W.subject,
      });
    await expect(draft()).rejects.toMatchObject(refusal('NOT_FOUND'));
    await db().staff_subject_assignments.create({
      data: {
        tenant_id: W.tenant,
        staff_id: W.drafterB,
        subject_id: W.subject,
      },
    });
    await expect(draft()).rejects.toMatchObject(refusal('NOT_FOUND'));
  });

  it('SR-005 an old milestone definition of another school answers as an absent one', async () => {
    const service = new MilestoneDefinitionService(db(), approvers, drafters);
    const draft = (over: { milestone_id?: string; intent_id?: string }) =>
      service.draft(drafter, {
        ...base(),
        domain: 'synthetic',
        milestone_name: 'Synthetic wording',
        age_range_months_min: 30,
        age_range_months_max: 40,
        indicators: ['synthetic indicator'],
        ...over,
      });
    const oldRow = (id: string, organization_id: string) =>
      db().developmental_milestones.create({
        data: {
          id,
          tenant_id: W.tenant,
          organization_id,
          domain: 'existing',
          milestone_name: 'Old definition',
          age_range_months_min: 1,
          age_range_months_max: 2,
        },
      });
    const [atB, atA] = [uuid(6500), uuid(6501)];
    await oldRow(atB, W.schoolB);
    await oldRow(atA, W.schoolA);

    await expect(draft({ milestone_id: atB })).rejects.toMatchObject(
      refusal('NOT_FOUND'),
    );
    await expect(draft({ intent_id: atB })).resolves.toMatchObject({
      version_no: 1,
    });
    // The school's own old row is refused as before, by id and by intent id.
    for (const taken of [{ milestone_id: atA }, { intent_id: atA }]) {
      await expect(draft(taken)).rejects.toMatchObject(
        refusal('EXISTING_ROW_UNRECONCILED'),
      );
    }
  });
}
