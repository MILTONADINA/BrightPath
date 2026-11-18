import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { TimetableVersionProjectionService } from './timetable-version-projection.service';
import {
  ACTOR,
  makePrisma,
  ORG,
  PERIOD,
  POLICY,
  POLICY_ID,
  PUBLISHED_ROW,
  SCOPE,
  SLOT,
  TENANT,
  VERSION,
} from './timetable-version.spec-helper';

/*
 * FR-001 (BP-BLUEPRINT-0514-001): the projection model is selected by the school's
 * configured, versioned allocation policy, never by institution taxonomy. Under
 * personal_registration the learner timetable is built from their exact current
 * registrations and the exact published section versions.
 */

const LEARNER = '00000000-0000-4000-8000-000000000a11';
const SECTION_A = '00000000-0000-4000-8000-000000000911';
const SECTION_B = '00000000-0000-4000-8000-000000000912';
const COHORT = SLOT.class_section_id;

async function build(
  allocationModel: 'personal_registration' | 'fixed_cohort',
  institutionType: string,
) {
  const prisma = makePrisma();
  // The school's taxonomy is deliberately the "opposite" of its policy.
  prisma.organizations.findFirst.mockResolvedValue({
    id: ORG,
    type: institutionType,
    institution_type: institutionType,
  });
  prisma.students.findFirst.mockResolvedValue({ id: LEARNER });
  prisma.timetable_policy_versions.findFirst.mockResolvedValue({
    ...POLICY,
    allocation_model: allocationModel,
  });
  prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
    version_id: VERSION,
  });
  prisma.timetable_versions.findFirst.mockResolvedValue({
    ...PUBLISHED_ROW,
    policy_versions: {
      policy_version_id: POLICY_ID,
      allocation_model: allocationModel,
    },
  });
  prisma.course_enrollments.findMany.mockResolvedValue([
    { section_id: SECTION_A, course_sections: { updated_at: null } },
    { section_id: SECTION_B, course_sections: { updated_at: null } },
  ]);
  prisma.student_enrollments.findFirst.mockResolvedValue({
    class_section_id: COHORT,
  });
  prisma.timetable_version_slots.findMany.mockResolvedValue([
    { ...SLOT, slot_no: 1 },
    { ...SLOT, slot_no: 2, local_day: 3 },
  ]);
  prisma.timetable_clash_exceptions.findMany.mockResolvedValue([]);
  const module = await Test.createTestingModule({
    providers: [
      TimetableVersionProjectionService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return { prisma, service: module.get(TimetableVersionProjectionService) };
}

const slotWhere = (prisma: ReturnType<typeof makePrisma>) =>
  prisma.timetable_version_slots.findMany.mock.calls[0][0].where;

describe('FR-001 the configured allocation policy, not institution taxonomy, selects the projection', () => {
  it('FR-001 personal_registration in a school typed as a primary school still projects exact registrations', async () => {
    const { service, prisma } = await build('personal_registration', 'primary');
    const result = await service.project(ACTOR, TENANT, SCOPE, LEARNER, PERIOD);
    expect(result.allocation_model).toBe('personal_registration');
    expect(slotWhere(prisma)).toEqual({
      tenant_id: TENANT,
      organization_id: ORG,
      version_id: VERSION,
      offering_version_id: { in: [SECTION_A, SECTION_B] },
    });
    expect(prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
  });

  it('FR-001 fixed_cohort in a school typed as a university still projects the cohort', async () => {
    const { service, prisma } = await build('fixed_cohort', 'university');
    const result = await service.project(ACTOR, TENANT, SCOPE, LEARNER, PERIOD);
    expect(result.allocation_model).toBe('fixed_cohort');
    expect(slotWhere(prisma)).toEqual({
      tenant_id: TENANT,
      organization_id: ORG,
      version_id: VERSION,
      cohort_ids: { hasSome: [COHORT] },
    });
    expect(prisma.course_enrollments.findMany).not.toHaveBeenCalled();
  });

  it('FR-001 registrations are read only in current statuses for this tenant and learner', async () => {
    const { service, prisma } = await build('personal_registration', 'tvet');
    await service.project(ACTOR, TENANT, SCOPE, LEARNER, PERIOD);
    expect(prisma.course_enrollments.findMany.mock.calls[0][0]).toMatchObject({
      where: {
        tenant_id: TENANT,
        student_id: LEARNER,
        status: { in: ['enrolled', 'active'] },
      },
    });
  });

  it('FR-001 the policy is read for the caller tenant and school, never a global default', async () => {
    const { service, prisma } = await build('personal_registration', 'college');
    await service.project(ACTOR, TENANT, SCOPE, LEARNER, PERIOD);
    const where =
      prisma.timetable_policy_versions.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({ tenant_id: TENANT, organization_id: ORG });
  });

  it('FR-001 the projection uses the exact published version the pointer names', async () => {
    const { service, prisma } = await build('personal_registration', 'college');
    const result = await service.project(ACTOR, TENANT, SCOPE, LEARNER, PERIOD);
    expect(result.version.id).toBe(VERSION);
    expect(
      prisma.timetable_versions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      id: VERSION,
      tenant_id: TENANT,
      organization_id: ORG,
      state: 'published',
    });
    expect(result.slots.map((s) => s.slot_no)).toEqual([1, 2]);
  });
});
