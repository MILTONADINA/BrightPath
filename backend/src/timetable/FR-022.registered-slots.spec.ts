import { Test } from '@nestjs/testing';
import { TertiaryMemoryDb } from '../common/testing/tertiary-memory-prisma';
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
const MAPPED = '00000000-0000-4000-8000-000000000501';
const OTHER_SECTION = '00000000-0000-4000-8000-000000000502';
const REGISTERED = '00000000-0000-4000-8000-000000000901';
const NOT_REGISTERED = '00000000-0000-4000-8000-000000000902';

/** [slot_no, class section, offering it names (null: a plain subject slot)]. */
const SLOTS: [number, string, string | null][] = [
  [1, MAPPED, REGISTERED],
  [2, MAPPED, NOT_REGISTERED],
  [3, MAPPED, null],
  [4, OTHER_SECTION, REGISTERED],
];

async function build(mappings: Record<string, unknown>[]) {
  const db = new TertiaryMemoryDb();
  const school = { tenant_id: TENANT, organization_id: ORG };
  db.seed('tertiary_course_enrolments', {
    id: 'enrolment-1',
    ...school,
    student_id: STUDENT,
    offering_id: REGISTERED,
  });
  for (const row of mappings) {
    db.seed('tertiary_offering_section_mappings', {
      ...school,
      offering_id: REGISTERED,
      ended_at: null,
      confirmed_at: new Date(),
      ...row,
    });
  }
  for (const [slot_no, class_section_id, offering] of SLOTS) {
    db.seed('timetable_version_slots', {
      ...SLOT,
      ...school,
      version_id: VERSION,
      slot_no,
      local_day: slot_no,
      class_section_id,
      cohort_ids: [class_section_id],
      offering_version_id: offering,
    });
  }
  const prisma = makePrisma();
  for (const table of [
    'course_enrollments',
    'tertiary_course_enrolments',
    'tertiary_course_enrolment_ends',
    'tertiary_offering_section_mappings',
    'timetable_version_slots',
  ]) {
    Object.assign(prisma, { [table]: db.delegate(table) });
  }
  prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
  prisma.timetable_policy_versions.findFirst.mockResolvedValue({
    ...POLICY,
    allocation_model: 'personal_registration',
  });
  prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
    version_id: VERSION,
  });
  prisma.timetable_versions.findFirst.mockResolvedValue({
    ...PUBLISHED_ROW,
    source_draft_id: null,
    policy_versions: {
      policy_version_id: POLICY_ID,
      allocation_model: 'personal_registration',
    },
  });
  const module = await Test.createTestingModule({
    providers: [
      TimetableVersionProjectionService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return module.get(TimetableVersionProjectionService);
}

const shown = async (mappings: Record<string, unknown>[]) => {
  const service = await build(mappings);
  const result = await service.project(ACTOR, TENANT, SCOPE, STUDENT, PERIOD);
  return result.slots.map((s) => s.slot_no);
};

const notice = async (mappings: Record<string, unknown>[]) => {
  const service = await build(mappings);
  const result = await service.project(ACTOR, TENANT, SCOPE, STUDENT, PERIOD);
  return result.section_notice;
};

describe('FR-022 a learner sees only the slots of what they are registered for', () => {
  it('FR-022-AC1 a mapped offering shows its own slots in its mapped section only', async () => {
    expect(await shown([{ class_section_id: MAPPED }])).toEqual([1]);
  });

  it('FR-022-AC1 an offering with no mapping in force shows no slot and says so', async () => {
    const ended = { class_section_id: MAPPED, ended_at: new Date() };
    expect(await shown([ended])).toEqual([]);
    expect(await notice([ended])).toBe('No section is mapped yet.');
    expect(await notice([{ class_section_id: MAPPED }])).toBeUndefined();
  });

  it('FR-022-AC1 a mapping of another school maps nothing here', async () => {
    const foreign = {
      class_section_id: MAPPED,
      organization_id: '00000000-0000-4000-8000-0000000000ff',
    };
    expect(await shown([foreign])).toEqual([]);
  });
});
