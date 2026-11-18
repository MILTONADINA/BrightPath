import { Test } from '@nestjs/testing';
import { ErrorCode } from '../common/errors/error-codes';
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

const STUDENT = '00000000-0000-4000-8000-000000000a01';
const SECTION = '00000000-0000-4000-8000-000000000501';
const OFFERING = '00000000-0000-4000-8000-000000000901';

async function build(allocation_model = 'fixed_cohort') {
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
    policy_versions: { policy_version_id: POLICY_ID, allocation_model },
  });
  prisma.student_enrollments.findFirst.mockResolvedValue({
    class_section_id: SECTION,
  });
  prisma.course_enrollments.findMany.mockResolvedValue([
    {
      section_id: OFFERING,
      course_sections: { updated_at: new Date('2026-08-01T00:00:00Z') },
    },
  ]);
  prisma.timetable_version_slots.findMany.mockResolvedValue([SLOT]);
  prisma.timetable_clash_exceptions.findMany.mockResolvedValue([]);
  const module = await Test.createTestingModule({
    providers: [
      TimetableVersionProjectionService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return { prisma, service: module.get(TimetableVersionProjectionService) };
}

describe('FR-001 / US-89.1 the allocation policy, not the institution type, selects the projection model', () => {
  it('FR-001 personal_registration projects exactly the learner registrations (offering versions)', async () => {
    const { prisma, service } = await build('personal_registration');
    const result = await service.project(ACTOR, TENANT, SCOPE, STUDENT, PERIOD);
    expect(result.allocation_model).toBe('personal_registration');
    expect(
      prisma.course_enrollments.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      student_id: STUDENT,
    });
    expect(
      prisma.timetable_version_slots.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      version_id: VERSION,
      offering_version_id: { in: [OFFERING] },
    });
    expect(prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
    expect(result.slots).toHaveLength(1);
    expect(result.retained).toBe(false);
  });

  it('FR-001 fixed_cohort projects the cohort schedule of the learner class section', async () => {
    const { prisma, service } = await build('fixed_cohort');
    const result = await service.project(ACTOR, TENANT, SCOPE, STUDENT, PERIOD);
    expect(
      prisma.timetable_version_slots.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      cohort_ids: { hasSome: [SECTION] },
    });
    expect(prisma.course_enrollments.findMany).not.toHaveBeenCalled();
    expect(result.allocation_model).toBe('fixed_cohort');
  });

  it('FR-001 a learner with no registration or cohort gets an honest empty projection', async () => {
    const { prisma, service } = await build('personal_registration');
    prisma.course_enrollments.findMany.mockResolvedValue([]);
    const result = await service.project(ACTOR, TENANT, SCOPE, STUDENT, PERIOD);
    expect(result.slots).toEqual([]);
    expect(prisma.timetable_version_slots.findMany).not.toHaveBeenCalled();
  });

  it('FR-001 a learner outside the caller school, or no published version, is the generic not-published answer', async () => {
    const { prisma, service } = await build();
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(
      service.project(ACTOR, TENANT, SCOPE, STUDENT, PERIOD),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.TIMETABLE_NO_PUBLISHED_VERSION },
    });
    expect(prisma.students.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      deleted_at: null,
    });
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
      version_id: null,
    });
    await expect(
      service.project(ACTOR, TENANT, SCOPE, STUDENT, PERIOD),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('FR-001 a school with no configured policy refuses the projection (no default model)', async () => {
    const { prisma, service } = await build();
    prisma.timetable_policy_versions.findFirst.mockResolvedValue(null);
    await expect(
      service.project(ACTOR, TENANT, SCOPE, STUDENT, PERIOD),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.TIMETABLE_POLICY_NOT_CONFIGURED },
    });
  });
});

describe('FR-002 / US-89.1 a changed policy or section version keeps the prior timetable and returns a reviewable conflict', () => {
  it('FR-002 an allocation policy change after publication retains the published timetable and reports the conflict', async () => {
    const { prisma, service } = await build('fixed_cohort');
    prisma.timetable_policy_versions.findFirst.mockResolvedValue({
      ...POLICY,
      id: 'policy-2',
      allocation_model: 'personal_registration',
    });
    const result = await service.project(ACTOR, TENANT, SCOPE, STUDENT, PERIOD);
    expect(result.retained).toBe(true);
    expect(result.version).toMatchObject({ id: VERSION, version_no: 1 });
    expect(result.version_conflicts).toEqual([
      {
        kind: 'allocation_policy',
        published_policy_version_id: POLICY_ID,
        current_policy_version_id: 'policy-2',
      },
    ]);
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
    expect(prisma.timetable_versions.create).not.toHaveBeenCalled();
  });

  it('FR-002 a policy version change without a model change is reported as a policy_version conflict', async () => {
    const { prisma, service } = await build('fixed_cohort');
    prisma.timetable_policy_versions.findFirst.mockResolvedValue({
      ...POLICY,
      id: 'policy-2',
    });
    const result = await service.project(ACTOR, TENANT, SCOPE, STUDENT, PERIOD);
    expect(result.version_conflicts).toEqual([
      {
        kind: 'policy_version',
        published_policy_version_id: POLICY_ID,
        current_policy_version_id: 'policy-2',
      },
    ]);
  });

  it('FR-002 a section changed after publication is a section_version conflict, the registration is not replaced', async () => {
    const { prisma, service } = await build('personal_registration');
    prisma.course_enrollments.findMany.mockResolvedValue([
      {
        section_id: OFFERING,
        course_sections: { updated_at: new Date('2026-10-01T00:00:00Z') },
      },
    ]);
    const result = await service.project(ACTOR, TENANT, SCOPE, STUDENT, PERIOD);
    expect(result.version_conflicts).toEqual([{ kind: 'section_version' }]);
    expect(result.slots).toHaveLength(1);
    expect(result.retained).toBe(true);
  });
});

describe('US-89.1 overlapping registered offerings are flagged, never silently dropped', () => {
  const second = {
    ...SLOT,
    slot_no: 2,
    local_start: new Date('1970-01-01T08:20:00Z'),
    local_end: new Date('1970-01-01T09:00:00Z'),
  };

  it('shows both overlapping slots flagged as a clash', async () => {
    const { prisma, service } = await build('personal_registration');
    prisma.timetable_version_slots.findMany.mockResolvedValue([SLOT, second]);
    const result = await service.project(ACTOR, TENANT, SCOPE, STUDENT, PERIOD);
    expect(
      result.slots.map((s) => [s.slot_no, s.clash, s.clash_excepted]),
    ).toEqual([
      [1, true, false],
      [2, true, false],
    ]);
  });

  it('marks the clash as excepted only while a recorded, unexpired exception covers the pair', async () => {
    const { prisma, service } = await build('personal_registration');
    prisma.timetable_version_slots.findMany.mockResolvedValue([SLOT, second]);
    prisma.timetable_clash_exceptions.findMany.mockResolvedValue([
      { slot_no_a: 1, slot_no_b: 2 },
    ]);
    const result = await service.project(ACTOR, TENANT, SCOPE, STUDENT, PERIOD);
    expect(result.slots.map((s) => s.clash_excepted)).toEqual([true, true]);
    expect(
      prisma.timetable_clash_exceptions.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      version_id: expect.any(String),
      expires_at: { gt: expect.any(Date) },
    });
  });

  it('does not flag non-overlapping slots and looks up no exceptions without a source draft', async () => {
    const { prisma, service } = await build('personal_registration');
    const later = {
      ...SLOT,
      slot_no: 3,
      local_start: new Date('1970-01-01T09:00:00Z'),
      local_end: new Date('1970-01-01T09:40:00Z'),
    };
    prisma.timetable_version_slots.findMany.mockResolvedValue([SLOT, later]);
    prisma.timetable_versions.findFirst.mockResolvedValue({
      ...PUBLISHED_ROW,
      source_draft_id: null,
      policy_versions: {
        policy_version_id: POLICY_ID,
        allocation_model: 'personal_registration',
      },
    });
    const result = await service.project(ACTOR, TENANT, SCOPE, STUDENT, PERIOD);
    expect(result.slots.every((s) => !s.clash)).toBe(true);
    expect(prisma.timetable_clash_exceptions.findMany).not.toHaveBeenCalled();
  });
});
