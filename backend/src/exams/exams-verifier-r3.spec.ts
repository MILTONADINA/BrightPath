import { NotFoundException } from '@nestjs/common';
import { LEARNER_STATUSES_PERMITTING_MEMBERSHIP } from '../enrolment-create/enrolment-prerequisite-policy.helper';
import { ExamSessionsQueryDto, GenerateSeatingDto } from './dto/exams.dto';
import {
  ID,
  T1,
  T2,
  SCHOOL_A,
  SCHOOL_B,
  adminA,
  adminAB,
  buildWorld,
  tenantAdmin,
} from './exams-cross-school.world.spec-helper';

const seatingRequest = (studentIds: string[]) =>
  Object.assign(new GenerateSeatingDto(), {
    exam_timetable_entry_id: ID.entryA,
    student_ids: studentIds,
    rooms: [{ name: 'Replacement hall', capacity: 10, rows: 2, columns: 5 }],
  });

// CTO-EXAM-SEATING-ATOMIC-001 / INV-TENANCY-034: current learner status,
// independent joined-person scope, and explicit filter ownership.
describe('R3 seating status is atomic', () => {
  it.each([
    'withdrawn',
    'graduated',
    'transferred',
    'suspended',
    'pending',
    null,
  ])(
    'refuses a non-deleted %s learner without replacing the existing plan',
    async (status) => {
      const { exams, double } = await buildWorld();
      double.tables.students.push({
        id: 'inactive-learner',
        tenant_id: T1,
        organization_id: SCHOOL_A,
        deleted_at: null,
        current_status: status,
      });
      const before = structuredClone(double.tables.exam_seating);
      const unknown = await exams
        .generateSeating(seatingRequest([ID.studentA, ID.unknown]), adminA())
        .catch((error: unknown) => error);
      const inactive = await exams
        .generateSeating(
          seatingRequest([ID.studentA, 'inactive-learner']),
          adminA(),
        )
        .catch((error: unknown) => error);
      expect(unknown).toBeInstanceOf(NotFoundException);
      expect(inactive).toBeInstanceOf(NotFoundException);
      expect((inactive as NotFoundException).getResponse()).toEqual(
        (unknown as NotFoundException).getResponse(),
      );
      expect(double.writes).toEqual([]);
      expect(double.tables.exam_seating).toEqual(before);
    },
  );

  it.each(LEARNER_STATUSES_PERMITTING_MEMBERSHIP)(
    'preserves seating for membership-permitted status %s and deduplicates ids',
    async (status) => {
      const { exams, double } = await buildWorld();
      const learner = double.tables.students.find(
        (row) => row.id === ID.studentA,
      )!;
      learner.current_status = status;
      await exams.generateSeating(
        seatingRequest([ID.studentA, ID.studentA]),
        adminA(),
      );
      const seats = double.tables.exam_seating.filter(
        (row) => row.exam_timetable_entry_id === ID.entryA,
      );
      expect(seats).toHaveLength(1);
      expect(seats[0]).toMatchObject({
        student_id: ID.studentA,
        room: 'Replacement hall',
      });
      expect(double.writes).toEqual([
        'exam_seating.deleteMany',
        'exam_seating.createMany',
      ]);
    },
  );
});

for (const [label, principal] of [
  ['school', adminA],
  ['multi-school', adminAB],
  ['tenant-wide', tenantAdmin],
] as const) {
  describe(`R3 joined people counts (${label})`, () => {
    // Deliberately corrupt legacy links: assignment/seat tenant is correct,
    // but each person's tenant and school must be checked independently.
    async function contaminatedWorld() {
      const world = await buildWorld();
      for (const [suffix, tenant, school] of [
        ['school', T1, SCHOOL_B],
        ['tenant', T2, SCHOOL_A],
      ]) {
        const person = {
          id: `foreign-${suffix}`,
          tenant_id: tenant,
          organization_id: school,
          deleted_at: null,
          current_status: 'active',
        };
        world.double.tables.students.push({ ...person });
        world.double.tables.staff.push({ ...person });
        world.double.tables.exam_seating.push({
          id: `bad-seat-${suffix}`,
          tenant_id: T1,
          exam_timetable_entry_id: ID.entryA,
          student_id: person.id,
        });
        world.double.tables.invigilator_assignments.push({
          id: `bad-assignment-${suffix}`,
          tenant_id: T1,
          exam_timetable_entry_id: ID.entryA,
          staff_id: person.id,
        });
      }
      return world;
    }

    it('statistics exclude foreign learners and staff on an own-school entry', async () => {
      const { sessions } = await contaminatedWorld();
      await expect(
        sessions.getStatistics(ID.sessionA, principal()),
      ).resolves.toEqual({
        totalExams: 1,
        totalCandidates: 1,
        totalInvigilators: 1,
      });
    });

    it('timetable projections exclude foreign learners and staff on an own-school entry', async () => {
      const { exams } = await contaminatedWorld();
      const entries = await exams.getTimetable(ID.sessionA, principal());
      expect(entries).toHaveLength(1);
      expect(entries[0]).toMatchObject({
        id: ID.entryA,
        exam_seating: { count: 1 },
        invigilator_assignments: { count: 1 },
      });
    });
  });
}

describe('R3 academic-year filter ownership', () => {
  const filter = (id: string) =>
    Object.assign(new ExamSessionsQueryDto(), { academic_year_id: id });

  it('foreign and missing academic years return the same 404, not empty success', async () => {
    const { sessions } = await buildWorld();
    const errors: NotFoundException[] = [];
    for (const id of ['ay-t2', ID.unknown]) {
      const error = await sessions
        .findAllSessions(adminA(), filter(id))
        .catch((reason: unknown) => reason);
      expect(error).toBeInstanceOf(NotFoundException);
      errors.push(error as NotFoundException);
    }
    expect(errors[0].getResponse()).toEqual(errors[1].getResponse());
  });

  it('retains own-year filtering, legitimate empty results, and omitted filters', async () => {
    const { sessions, double } = await buildWorld();
    double.tables.academic_years.push({ id: 'empty-year', tenant_id: T1 });
    const own = await sessions.findAllSessions(adminA(), filter('ay-1'));
    expect(own.map((row) => row.id)).toEqual([ID.sessionA]);
    await expect(
      sessions.findAllSessions(adminA(), filter('empty-year')),
    ).resolves.toEqual([]);
    const unfiltered = await sessions.findAllSessions(
      adminA(),
      new ExamSessionsQueryDto(),
    );
    expect(unfiltered.map((row) => row.id)).toEqual([ID.sessionA]);
  });
});
