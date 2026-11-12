import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { projectionConflicts } from './timetable-version-projection.helper';
import { TimetableVersionProjectionService } from './timetable-version-projection.service';
import {
  ACTOR,
  makePrisma,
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
 * FR-002 (BP-BLUEPRINT-0514-001): a changed allocation policy or section version never
 * silently replaces a registration or a learner timetable; the prior timetable is
 * retained and a reviewable version conflict is returned.
 */

const LEARNER = '00000000-0000-4000-8000-000000000a21';
const SECTION = '00000000-0000-4000-8000-000000000921';
const NEW_POLICY = '00000000-0000-4000-8000-0000000000f9';
const PUBLISHED_AT = PUBLISHED_ROW.published_at;

async function build(opts: {
  currentModel: 'personal_registration' | 'fixed_cohort';
  currentPolicyId: string;
  publishedModel: 'personal_registration' | 'fixed_cohort';
  sectionUpdatedAt: Date | null;
}) {
  const prisma = makePrisma();
  prisma.students.findFirst.mockResolvedValue({ id: LEARNER });
  prisma.timetable_policy_versions.findFirst.mockResolvedValue({
    ...POLICY,
    id: opts.currentPolicyId,
    allocation_model: opts.currentModel,
  });
  prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
    version_id: VERSION,
  });
  prisma.timetable_versions.findFirst.mockResolvedValue({
    ...PUBLISHED_ROW,
    policy_versions: {
      policy_version_id: POLICY_ID,
      allocation_model: opts.publishedModel,
    },
  });
  prisma.course_enrollments.findMany.mockResolvedValue([
    {
      section_id: SECTION,
      course_sections: { updated_at: opts.sectionUpdatedAt },
    },
  ]);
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

/** Every delegate method that could replace a registration or a timetable. */
function writeCalls(prisma: ReturnType<typeof makePrisma>) {
  const writes = [
    'create',
    'createMany',
    'update',
    'updateMany',
    'delete',
    'deleteMany',
    'upsert',
  ];
  let count =
    prisma.$queryRaw.mock.calls.length + prisma.$transaction.mock.calls.length;
  for (const delegate of Object.values(prisma)) {
    if (!delegate || typeof delegate !== 'object') continue;
    for (const method of writes) {
      const fn = (delegate as Record<string, jest.Mock | undefined>)[method];
      if (fn && jest.isMockFunction(fn)) count += fn.mock.calls.length;
    }
  }
  return count;
}

describe('FR-002 a changed policy or section version keeps the prior timetable and returns a conflict', () => {
  it('FR-002 a switch from fixed_cohort to personal_registration retains the published version and writes nothing', async () => {
    const { service, prisma } = await build({
      currentModel: 'personal_registration',
      currentPolicyId: NEW_POLICY,
      publishedModel: 'fixed_cohort',
      sectionUpdatedAt: null,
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
    ]);
    expect(writeCalls(prisma)).toBe(0);
  });

  it('FR-002 a section version changed after publication is reported, the registration is still projected', async () => {
    const { service, prisma } = await build({
      currentModel: 'personal_registration',
      currentPolicyId: POLICY_ID,
      publishedModel: 'personal_registration',
      sectionUpdatedAt: new Date(PUBLISHED_AT.getTime() + 60_000),
    });
    const result = await service.project(ACTOR, TENANT, SCOPE, LEARNER, PERIOD);
    expect(result.retained).toBe(true);
    expect(result.version_conflicts).toEqual([{ kind: 'section_version' }]);
    expect(result.slots).toHaveLength(1);
    expect(writeCalls(prisma)).toBe(0);
  });

  it('FR-002 nothing changed since publication: no conflict and not marked retained', async () => {
    const { service } = await build({
      currentModel: 'personal_registration',
      currentPolicyId: POLICY_ID,
      publishedModel: 'personal_registration',
      sectionUpdatedAt: new Date(PUBLISHED_AT.getTime() - 60_000),
    });
    const result = await service.project(ACTOR, TENANT, SCOPE, LEARNER, PERIOD);
    expect(result.retained).toBe(false);
    expect(result.version_conflicts).toEqual([]);
  });

  it('FR-002 a version with no policy snapshot is never assumed current', () => {
    const conflicts = projectionConflicts(
      { published_at: PUBLISHED_AT, policy_versions: null },
      { id: POLICY_ID, allocation_model: 'fixed_cohort' },
      [],
    );
    expect(conflicts).toEqual([
      {
        kind: 'allocation_policy',
        published_policy_version_id: null,
        current_policy_version_id: POLICY_ID,
      },
    ]);
  });

  it('FR-002 policy and section changes together are both reviewable', () => {
    const conflicts = projectionConflicts(
      {
        published_at: PUBLISHED_AT,
        policy_versions: {
          policy_version_id: POLICY_ID,
          allocation_model: 'fixed_cohort',
        },
      },
      { id: NEW_POLICY, allocation_model: 'fixed_cohort' },
      [new Date(PUBLISHED_AT.getTime() + 1)],
    );
    expect(conflicts.map((c) => c.kind)).toEqual([
      'policy_version',
      'section_version',
    ]);
  });
});
