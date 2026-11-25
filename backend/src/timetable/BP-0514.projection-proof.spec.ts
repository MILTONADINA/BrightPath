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

const LEARNER = '00000000-0000-4000-8000-000000000b11';
const SECTION = '00000000-0000-4000-8000-000000000b21';
const NEW_POLICY = '00000000-0000-4000-8000-000000000b99';
type Model = 'personal_registration' | 'fixed_cohort';

async function build(opts: {
  model: Model;
  publishedModel?: Model;
  policyId?: string;
  registrations?: unknown[];
  sectionUpdatedAt?: Date | null;
}) {
  const prisma = makePrisma();
  prisma.students.findFirst.mockResolvedValue({ id: LEARNER });
  prisma.timetable_policy_versions.findFirst.mockResolvedValue({
    ...POLICY,
    id: opts.policyId ?? POLICY_ID,
    allocation_model: opts.model,
  });
  prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
    version_id: VERSION,
  });
  prisma.timetable_versions.findFirst.mockResolvedValue({
    ...PUBLISHED_ROW,
    policy_versions: {
      policy_version_id: POLICY_ID,
      allocation_model: opts.publishedModel ?? opts.model,
    },
  });
  prisma.course_enrollments.findMany.mockResolvedValue(
    opts.registrations ?? [
      {
        section_id: SECTION,
        course_sections: { updated_at: opts.sectionUpdatedAt ?? null },
      },
    ],
  );
  prisma.student_enrollments.findFirst.mockResolvedValue({
    class_section_id: SLOT.class_section_id,
  });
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

describe('BP-BLUEPRINT-0514-001 FR-001 the allocation policy selects the projection model', () => {
  it('BP-BLUEPRINT-0514-001 FR-001 a learner with no current registration under personal_registration gets an empty timetable, never a cohort substitute', async () => {
    const { service, prisma } = await build({
      model: 'personal_registration',
      registrations: [],
    });
    const result = await service.project(ACTOR, TENANT, SCOPE, LEARNER, PERIOD);
    expect(result.allocation_model).toBe('personal_registration');
    expect(result.slots).toEqual([]);
    expect(prisma.timetable_version_slots.findMany).not.toHaveBeenCalled();
    expect(prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0514-001 FR-001 the learner is looked up inside the caller tenant and school, so a foreign learner has no timetable', async () => {
    const { service, prisma } = await build({ model: 'personal_registration' });
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(
      service.project(ACTOR, TENANT, SCOPE, LEARNER, PERIOD),
    ).rejects.toMatchObject({ status: 404 });
    expect(prisma.students.findFirst.mock.calls[0][0].where).toMatchObject({
      id: LEARNER,
      tenant_id: TENANT,
      organization_id: ORG,
    });
    expect(prisma.timetable_version_slots.findMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0514-001 FR-001 no published version for the period means no timetable rather than a draft', async () => {
    const { service, prisma } = await build({ model: 'fixed_cohort' });
    prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
      version_id: null,
    });
    await expect(
      service.project(ACTOR, TENANT, SCOPE, LEARNER, PERIOD),
    ).rejects.toMatchObject({ status: 404 });
    expect(prisma.timetable_version_slots.findMany).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0514-001 FR-002 a changed policy or section version never silently replaces the timetable', () => {
  it('BP-BLUEPRINT-0514-001 FR-002 a policy change and a section change are reported together while the published version stays', async () => {
    const { service } = await build({
      model: 'personal_registration',
      publishedModel: 'fixed_cohort',
      policyId: NEW_POLICY,
      sectionUpdatedAt: new Date(PUBLISHED_ROW.published_at.getTime() + 1000),
    });
    const result = await service.project(ACTOR, TENANT, SCOPE, LEARNER, PERIOD);
    expect(result.retained).toBe(true);
    expect(result.version.id).toBe(VERSION);
    expect(result.version_conflicts).toEqual([
      {
        kind: 'allocation_policy',
        published_policy_version_id: POLICY_ID,
        current_policy_version_id: NEW_POLICY,
      },
      { kind: 'section_version' },
    ]);
  });

  it('BP-BLUEPRINT-0514-001 FR-002 projecting after a conflict performs no write of any kind', async () => {
    const { service, prisma } = await build({
      model: 'personal_registration',
      publishedModel: 'fixed_cohort',
      policyId: NEW_POLICY,
    });
    await service.project(ACTOR, TENANT, SCOPE, LEARNER, PERIOD);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
    expect(prisma.timetable_versions.create).not.toHaveBeenCalled();
    expect(prisma.timetable_version_slots.deleteMany).not.toHaveBeenCalled();
    expect(prisma.timetable_version_slots.createMany).not.toHaveBeenCalled();
  });
});
