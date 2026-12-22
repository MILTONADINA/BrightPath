import { fakeDb } from '../../departments/school-records/school-record-fake-db.spec-helper';
import { seedWorld } from '../../departments/school-records/school-record-world.spec-helper';
import { subjectAssignmentScenarios } from './subject-assignment.scenario.spec-helper';

describe('feature-62 governed staff subject assignment', () => {
  const db = fakeDb();
  beforeAll(() => seedWorld(db.prisma));
  subjectAssignmentScenarios(() => db.prisma);

  it('SR-AC4 every query carries its tenant and school predicates', () => {
    expect(db.census()).toMatchInlineSnapshot(`
      [
        "academic_years: id tenant_id x2",
        "classes: id organization_id tenant_id x5",
        "school_record_publications: intent_id tenant_id x4",
        "school_record_versions: effective_from family publication tenant_id x9",
        "school_record_versions: family id organization_id tenant_id x11",
        "school_record_versions: family organization_id publication record_key tenant_id x4",
        "school_record_versions: family organization_id record_key tenant_id x7",
        "school_record_versions: family organization_id tenant_id x1",
        "school_record_versions: intent_id tenant_id x14",
        "schools: organization_id tenant_id x11",
        "staff: deleted_at id organization_id tenant_id x13",
        "staff: deleted_at id tenant_id x3",
        "staff: deleted_at organization_id tenant_id user_id x14",
        "staff_subject_assignments: academic_year_id class_id staff_id subject_id tenant_id x14",
        "staff_subject_assignments: staff_id tenant_id x3",
        "subjects: department_id id tenant_id x1",
        "subjects: id tenant_id x15",
      ]
    `);
  });
});
