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
const SECTION = '00000000-0000-4000-8000-000000000501';
const KEPT = '00000000-0000-4000-8000-000000000901';
const ENDED = '00000000-0000-4000-8000-000000000902';

/** Slots, section registrations and course enrolments are filtered by real WHEREs. */
async function build(absent?: string) {
  const db = new TertiaryMemoryDb();
  const school = { tenant_id: TENANT, organization_id: ORG };
  db.seed('course_enrollments', {
    tenant_id: TENANT,
    student_id: STUDENT,
    section_id: SECTION,
    status: 'enrolled',
    course_sections: { updated_at: new Date('2026-08-01T00:00:00Z') },
  });
  for (const offering of [KEPT, ENDED]) {
    db.seed('tertiary_course_enrolments', {
      id: `enrolment-${offering}`,
      ...school,
      student_id: STUDENT,
      offering_id: offering,
    });
  }
  // FR-022.1: an offering shows its slots only in a section it is mapped to.
  db.seed('tertiary_offering_section_mappings', {
    ...school,
    offering_id: KEPT,
    class_section_id: SLOT.class_section_id,
    ended_at: null,
    confirmed_at: new Date(),
  });
  db.seed('tertiary_course_enrolment_ends', {
    ...school,
    enrolment_id: `enrolment-${ENDED}`,
  });
  [SECTION, KEPT, ENDED].forEach((registered, i) =>
    db.seed('timetable_version_slots', {
      ...SLOT,
      ...school,
      version_id: VERSION,
      slot_no: i + 1,
      local_day: i + 1,
      offering_version_id: registered,
    }),
  );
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
  if (absent) {
    const missing = Object.assign(new Error('table does not exist'), {
      code: 'P2021',
    });
    Object.assign(prisma, {
      [absent]: { findMany: () => Promise.reject(missing) },
    });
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

describe('FR-020 the personal timetable reads course enrolments in force', () => {
  it('AC3 shows the section registration as before and the offering enrolled, never the ended one', async () => {
    const service = await build();
    const result = await service.project(ACTOR, TENANT, SCOPE, STUDENT, PERIOD);
    expect(result.slots.map((s) => s.slot_no)).toEqual([1, 2]);
    expect(result.version_conflicts).toEqual([]);
  });

  it.each(['tertiary_course_enrolments', 'tertiary_course_enrolment_ends'])(
    'AC7 while %s is not applied, the refusal names its own migration',
    async (table) => {
      const service = await build(table);
      await expect(
        service.project(ACTOR, TENANT, SCOPE, STUDENT, PERIOD),
      ).rejects.toMatchObject({
        status: 503,
        migration: '20261223016000_tertiary_course_enrolments.sql',
      });
    },
  );
});
