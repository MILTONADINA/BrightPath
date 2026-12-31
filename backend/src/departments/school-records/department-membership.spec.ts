import { DepartmentMembershipService } from './department-membership.service';
import { departmentMembershipScenarios } from './department-membership.scenario.spec-helper';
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

describe('feature-62 governed department membership', () => {
  const db = fakeDb();
  beforeAll(() => seedWorld(db.prisma));
  departmentMembershipScenarios(() => db.prisma);

  it('SR-AC4 every query carries its tenant and school predicates', () => {
    expect(db.census()).toMatchInlineSnapshot(`
      [
        "assessments: OR is_published subjects tenant_id x3",
        "department_delegations: OR department_id is_active tenant_id x3",
        "departments: id organization_id tenant_id x29",
        "grades: OR deleted_at marks_obtained max_marks percentage subjects tenant_id x3",
        "grades: OR deleted_at marks_obtained max_marks subjects tenant_id x3",
        "grades: OR deleted_at subjects tenant_id verified_at x3",
        "hod_assignments: department_id tenant_id x3",
        "school_record_publications: intent_id tenant_id x9",
        "school_record_versions: effective_from family organization_id publication record_key tenant_id x11",
        "school_record_versions: effective_from family publication record_key tenant_id x2",
        "school_record_versions: family id organization_id tenant_id x23",
        "school_record_versions: family organization_id publication record_key tenant_id x11",
        "school_record_versions: family organization_id record_key tenant_id x14",
        "school_record_versions: family organization_id tenant_id x3",
        "school_record_versions: intent_id tenant_id x21",
        "schools: organization_id tenant_id x21",
        "staff: OR deleted_at organization_id tenant_id user_id x3",
        "staff: deleted_at department organization_id tenant_id x3",
        "staff: deleted_at id organization_id tenant_id x19",
        "staff: deleted_at id tenant_id user_id x1",
        "staff: deleted_at id tenant_id x5",
        "staff: deleted_at organization_id tenant_id user_id x22",
        "staff: organization_id tenant_id user_id x3",
        "staff_departments: department_id left_at staff tenant_id x3",
        "staff_departments: department_id staff_id tenant_id x16",
        "staff_departments: staff_id tenant_id x5",
        "subjects: department_id is_active tenant_id x3",
      ]
    `);
  });

  it('SR-AC5 a concurrent draft or publication answers VERSION_CONFLICT, never two facts', async () => {
    const service = new DepartmentMembershipService(
      db.prisma,
      new NamedApprovers().name(W.schoolA, 'staff_department', W.approverUser),
      new Drafters({ [`${W.tenant}|${W.drafterUser}`]: [W.schoolA] }),
    );
    const body = (n: number) => ({
      school_id: W.schoolA,
      intent_id: uuid(n),
      effective_from: '2026-01-01T00:00:00.000Z',
      reason: 'race',
      staff_id: W.member,
      department_id: W.deptA,
    });
    const conflict = {
      status: 'rejected',
      reason: { response: { code: 'SCHOOL_RECORD.VERSION_CONFLICT' } },
    };
    const drafts = await Promise.allSettled([
      service.draft(drafter, body(601)),
      service.draft(drafter, body(602)),
    ]);
    expect(drafts).toMatchObject([{ status: 'fulfilled' }, conflict]);

    const first = await service.draft(drafter, body(603));
    const second = await service.draft(drafter, body(604));
    const intent = { school_id: W.schoolA, intent_id: uuid(605) };
    const publications = await Promise.allSettled([
      service.publish(approver, first.id, intent),
      service.publish(approver, second.id, intent),
    ]);
    expect(publications).toMatchObject([{ status: 'fulfilled' }, conflict]);
  });
});
