import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TimetableVersionProjectionService } from './timetable-version-projection.service';
import { TimetableVersionUtilizationService } from './timetable-version-utilization.service';
import { TimetableVersionViewController } from './timetable-version-view.controller';
import {
  ACTOR,
  PERIOD,
  POLICY,
  POLICY_ID,
  PUBLISHED_ROW,
  SCOPE,
  SLOT,
  TENANT,
  VERSION,
  makePrisma,
} from './timetable-version.spec-helper';

const STUDENT = '00000000-0000-4000-8000-000000000a01';
const SECTION = '00000000-0000-4000-8000-000000000501';
const OFFERING = '00000000-0000-4000-8000-000000000901';
const OTHER_POLICY = '00000000-0000-4000-8000-0000000000f9';

/** The learner-projection double: one published version, two overlapping slots. */
function projectionPrisma(allocation_model: string, snapshotPolicy: string) {
  const prisma = makePrisma();
  prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
  prisma.timetable_policy_versions.findFirst.mockResolvedValue({
    ...POLICY,
    allocation_model,
  });
  prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
    version_id: VERSION,
  });
  prisma.timetable_versions.findFirst.mockResolvedValue({
    ...PUBLISHED_ROW,
    policy_versions: {
      policy_version_id: snapshotPolicy,
      allocation_model: 'fixed_cohort',
    },
  });
  prisma.student_enrollments.findFirst.mockResolvedValue({
    class_section_id: SECTION,
  });
  prisma.course_enrollments.findMany.mockResolvedValue([
    {
      section_id: OFFERING,
      course_sections: { updated_at: new Date('2026-10-01T00:00:00Z') },
    },
  ]);
  prisma.timetable_version_slots.findMany.mockResolvedValue([
    SLOT,
    { ...SLOT, slot_no: 2, room_id: null },
  ]);
  prisma.timetable_clash_exceptions.findMany.mockResolvedValue([]);
  return prisma;
}

/** INV-CONTRACT-023: the learner projection and utilization report publish what their services return. */
describe('INV-CONTRACT-023 timetable view responses match their published DTOs', () => {
  it('projectStudent: cohort model with no conflict, registration model with clashes and conflicts', async () => {
    const project = (model: string, snapshot: string) =>
      new TimetableVersionProjectionService(
        selectHonouringPrisma(projectionPrisma(model, snapshot)) as never,
      ).project(ACTOR, TENANT, SCOPE, STUDENT, PERIOD);
    const cohort = await project('fixed_cohort', POLICY_ID);
    const personal = await project('personal_registration', OTHER_POLICY);
    expect(cohort.version_conflicts).toEqual([]);
    expect(personal.version_conflicts.map((c) => c.kind)).toEqual([
      'allocation_policy',
      'section_version',
    ]);
    const mismatches = [cohort, personal].flatMap((body) =>
      routeResponseMismatches(
        TimetableVersionViewController,
        'projectStudent',
        body,
      ),
    );
    expect(mismatches).toEqual([]);
  });

  it('utilizationReport: a complete report and one with nothing published', async () => {
    const prisma = makePrisma();
    prisma.terms.findFirst.mockResolvedValue({
      start_date: new Date('2026-09-01T00:00:00Z'),
      end_date: new Date('2026-12-15T00:00:00Z'),
    });
    prisma.timetable_publication_pointer.findFirst
      .mockResolvedValueOnce({ version_id: VERSION, pointer_version: 2 })
      .mockResolvedValueOnce(null);
    prisma.timetable_versions.findFirst.mockResolvedValue(PUBLISHED_ROW);
    prisma.timetable_policy_versions.findFirst.mockResolvedValue(POLICY);
    prisma.timetable_withdrawals.findFirst.mockResolvedValue(null);
    prisma.$queryRaw.mockResolvedValue([
      { resource_kind: 'room', resources: 3, reserved_minutes: 1200 },
    ]);
    const service = new TimetableVersionUtilizationService(
      selectHonouringPrisma(prisma) as never,
    );
    const query = { period_id: PERIOD, from: '2026-09-07', to: '2026-09-30' };
    const complete = await service.report(ACTOR, TENANT, SCOPE, query);
    const omitted = await service.report(ACTOR, TENANT, SCOPE, query);
    expect(complete.completeness.complete).toBe(true);
    expect(omitted.source_versions.published_version_id).toBeNull();
    const mismatches = [complete, omitted].flatMap((body) =>
      routeResponseMismatches(
        TimetableVersionViewController,
        'utilizationReport',
        body,
      ),
    );
    expect(mismatches).toEqual([]);
  });
});
