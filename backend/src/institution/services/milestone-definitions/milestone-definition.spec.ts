import { fakeDb } from '../../../departments/school-records/school-record-fake-db.spec-helper';
import { seedWorld } from '../../../departments/school-records/school-record-world.spec-helper';
import { milestoneDefinitionScenarios } from './milestone-definition.scenario.spec-helper';

describe('feature-62 governed developmental milestone definition', () => {
  const db = fakeDb();
  beforeAll(() => seedWorld(db.prisma));
  milestoneDefinitionScenarios(() => db.prisma);

  it('SR-AC4 every query carries its tenant and school predicates', () => {
    expect(db.census()).toMatchInlineSnapshot(`
      [
        "child_milestone_progress: milestone_id student_id tenant_id x1",
        "child_milestone_progress: student_id tenant_id x2",
        "developmental_milestones: AND domain id tenant_id x4",
        "developmental_milestones: AND id tenant_id x4",
        "developmental_milestones: AND tenant_id x1",
        "developmental_milestones: OR id tenant_id x14",
        "developmental_milestones: id tenant_id x22",
        "profiles: id x18",
        "school_record_publications: intent_id tenant_id x7",
        "school_record_versions: effective_from family publication tenant_id x16",
        "school_record_versions: family id organization_id tenant_id x15",
        "school_record_versions: family organization_id publication record_key tenant_id x8",
        "school_record_versions: family organization_id record_key tenant_id x16",
        "school_record_versions: family organization_id tenant_id x1",
        "school_record_versions: family publication record_key tenant_id x5",
        "school_record_versions: family publication tenant_id x17",
        "school_record_versions: intent_id tenant_id x14",
        "schools: organization_id tenant_id x15",
        "staff: deleted_at organization_id tenant_id user_id x14",
        "staff: organization_id tenant_id user_id x1",
        "staff: tenant_id user_id x7",
        "students: deleted_at id organization_id tenant_id x7",
        "students: id tenant_id x8",
        "user_roles: tenant_id user_id x18",
      ]
    `);
  });
});
