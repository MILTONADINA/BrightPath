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
 * US-89.1 independent test: register a learner in two offerings under a
 * personal-timetable policy, the projection shows exactly those offering versions;
 * switch to a fixed-cohort policy, it shows the cohort schedule; change a section
 * version, the prior timetable is retained and a reviewable conflict is returned.
 *
 * The published slots live in an in-memory store that applies the service's where
 * clause, so the results reflect what the predicates really select.
 */

const LEARNER = '00000000-0000-4000-8000-000000000a31';
const CALCULUS = '00000000-0000-4000-8000-000000000931';
const PHYSICS = '00000000-0000-4000-8000-000000000932';
const CHEMISTRY = '00000000-0000-4000-8000-000000000933';
const COHORT = '00000000-0000-4000-8000-000000000531';
const OTHER_COHORT = '00000000-0000-4000-8000-000000000532';
const POLICY_V2 = '00000000-0000-4000-8000-0000000000fb';

const STORE = [
  {
    ...SLOT,
    slot_no: 1,
    offering_version_id: CALCULUS,
    cohort_ids: [OTHER_COHORT],
    local_day: 1,
  },
  {
    ...SLOT,
    slot_no: 2,
    offering_version_id: PHYSICS,
    cohort_ids: [OTHER_COHORT],
    local_day: 2,
  },
  {
    ...SLOT,
    slot_no: 3,
    offering_version_id: CHEMISTRY,
    cohort_ids: [OTHER_COHORT],
    local_day: 3,
  },
  {
    ...SLOT,
    slot_no: 4,
    offering_version_id: null,
    cohort_ids: [COHORT],
    local_day: 4,
  },
  {
    ...SLOT,
    slot_no: 5,
    offering_version_id: null,
    cohort_ids: [COHORT, OTHER_COHORT],
    local_day: 5,
  },
].map((row) => ({
  ...row,
  tenant_id: TENANT,
  organization_id: ORG,
  version_id: VERSION,
}));

type SlotWhere = {
  tenant_id: string;
  organization_id: string;
  version_id: string;
  offering_version_id?: { in: string[] };
  cohort_ids?: { hasSome: string[] };
};

function slotStore(args: { where: SlotWhere }) {
  const w = args.where;
  return Promise.resolve(
    STORE.filter(
      (r) =>
        r.tenant_id === w.tenant_id &&
        r.organization_id === w.organization_id &&
        r.version_id === w.version_id &&
        (!w.offering_version_id ||
          (r.offering_version_id !== null &&
            w.offering_version_id.in.includes(r.offering_version_id))) &&
        (!w.cohort_ids ||
          r.cohort_ids.some((c) => w.cohort_ids?.hasSome.includes(c))),
    ),
  );
}

async function build(opts: {
  model: 'personal_registration' | 'fixed_cohort';
  policyId?: string;
  sectionChangedAt?: Date | null;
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
      allocation_model: 'personal_registration',
    },
  });
  prisma.course_enrollments.findMany.mockResolvedValue([
    {
      section_id: CALCULUS,
      course_sections: { updated_at: opts.sectionChangedAt ?? null },
    },
    { section_id: PHYSICS, course_sections: { updated_at: null } },
  ]);
  prisma.student_enrollments.findFirst.mockResolvedValue({
    class_section_id: COHORT,
  });
  prisma.timetable_version_slots.findMany.mockImplementation(slotStore);
  prisma.timetable_clash_exceptions.findMany.mockResolvedValue([]);
  const module = await Test.createTestingModule({
    providers: [
      TimetableVersionProjectionService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  const service = module.get(TimetableVersionProjectionService);
  return () => service.project(ACTOR, TENANT, SCOPE, LEARNER, PERIOD);
}

describe('US-89.1 project timetables from the approved registration or cohort model', () => {
  it('US-89.1 a personal timetable shows exactly the two registered offering versions', async () => {
    const result = await (await build({ model: 'personal_registration' }))();
    expect(result.slots.map((s) => s.slot_no)).toEqual([1, 2]);
    expect(result.version_conflicts).toEqual([]);
    expect(result.retained).toBe(false);
  });

  it('US-89.1 under fixed_cohort the same learner gets the cohort schedule, not a substitute', async () => {
    const result = await (
      await build({ model: 'fixed_cohort', policyId: POLICY_V2 })
    )();
    expect(result.allocation_model).toBe('fixed_cohort');
    expect(result.slots.map((s) => s.slot_no)).toEqual([4, 5]);
  });

  it('US-89.1 the switched policy keeps the prior published timetable and returns a reviewable conflict', async () => {
    const result = await (
      await build({ model: 'fixed_cohort', policyId: POLICY_V2 })
    )();
    expect(result.version.id).toBe(VERSION);
    expect(result.retained).toBe(true);
    expect(result.version_conflicts).toContainEqual(
      expect.objectContaining({
        kind: 'allocation_policy',
        current_policy_version_id: POLICY_V2,
      }),
    );
  });

  it('US-89.1 a changed section version retains the registration and flags the conflict', async () => {
    const changed = new Date(PUBLISHED_ROW.published_at.getTime() + 3_600_000);
    const result = await (
      await build({ model: 'personal_registration', sectionChangedAt: changed })
    )();
    expect(result.slots.map((s) => s.slot_no)).toEqual([1, 2]);
    expect(result.retained).toBe(true);
    expect(result.version_conflicts).toEqual([{ kind: 'section_version' }]);
  });

  it('US-89.1 a personal timetable flags, and never drops, two registered offerings that overlap', async () => {
    STORE[1].local_day = 1;
    try {
      const result = await (await build({ model: 'personal_registration' }))();
      expect(result.slots).toHaveLength(2);
      expect(result.slots.every((s) => 'clash' in s && s.clash === true)).toBe(
        true,
      );
    } finally {
      STORE[1].local_day = 2;
    }
  });
});

describe('BP-BLUEPRINT-0514-001 US-89.1 independent test', () => {
  it('BP-BLUEPRINT-0514-001 US-89.1: two registered offerings project exactly, the cohort policy projects the cohort schedule, and a changed section or policy retains the prior timetable with a reviewable conflict', async () => {
    const personal = await (await build({ model: 'personal_registration' }))();
    expect(personal.slots.map((s) => s.slot_no)).toEqual([1, 2]);
    expect(personal.retained).toBe(false);
    const cohort = await (
      await build({ model: 'fixed_cohort', policyId: POLICY_V2 })
    )();
    expect(cohort.allocation_model).toBe('fixed_cohort');
    expect(cohort.slots.map((s) => s.slot_no)).toEqual([4, 5]);
    expect(cohort.version.id).toBe(VERSION);
    expect(cohort.retained).toBe(true);
    expect(cohort.version_conflicts).toContainEqual(
      expect.objectContaining({ kind: 'allocation_policy' }),
    );
    const changed = new Date(PUBLISHED_ROW.published_at.getTime() + 60_000);
    const section = await (
      await build({ model: 'personal_registration', sectionChangedAt: changed })
    )();
    expect(section.slots.map((s) => s.slot_no)).toEqual([1, 2]);
    expect(section.version_conflicts).toEqual([{ kind: 'section_version' }]);
  });
});
