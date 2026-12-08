import 'reflect-metadata';
import { NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { StudentSchoolScopeGuard } from '../common/guards/school-scoped-resource.guards';
import {
  CreateExamTimetableEntryDto,
  GenerateSeatingDto,
} from './dto/exams.dto';
import { ExamsController } from './exams.controller';
import {
  ID,
  adminA,
  adminT2,
  buildWorld,
  teacherA,
  tenantAdmin,
} from './exams-cross-school.world.spec-helper';

/**
 * SEC-009 / AZ-001 + AZ-003 (timetable, seating): ExamsController reads and
 * writes across the schools of ONE tenant unless every query carries the
 * school predicate. Two schools of one tenant plus a second tenant.
 */
const entryDto = (sessionId: string) =>
  Object.assign(new CreateExamTimetableEntryDto(), {
    exam_session_id: sessionId,
    subject_id: 'subject-1',
    exam_date: '2026-03-10',
    start_time: '08:00',
    end_time: '10:00',
    duration_minutes: 120,
  });

const seatingDto = (entryId: string, studentIds: string[]) =>
  Object.assign(new GenerateSeatingDto(), {
    exam_timetable_entry_id: entryId,
    student_ids: studentIds,
    rooms: [{ name: 'R1', capacity: 10, rows: 2, columns: 5 }],
  });

const seatsOf = (
  rows: { exam_timetable_entry_id?: unknown; student_id?: unknown }[],
  entryId: string,
) =>
  rows
    .filter((r) => r.exam_timetable_entry_id === entryId)
    .map((r) => r.student_id);

describe('exams controller — school scope (AZ-001, AZ-003)', () => {
  describe('POST exams/timetable', () => {
    it('refuses a sibling-school session with 404 and writes no row', async () => {
      const { exams, double } = await buildWorld();
      await expect(
        exams.createTimetableEntry(entryDto(ID.sessionB), adminA()),
      ).rejects.toThrow(NotFoundException);
      expect(double.writes).toEqual([]);
      expect(double.tables.exam_timetable_entries).toHaveLength(2);
    });

    it('creates the entry on an own-school session', async () => {
      const { exams } = await buildWorld();
      await expect(
        exams.createTimetableEntry(entryDto(ID.sessionA), adminA()),
      ).resolves.toMatchObject({ exam_session_id: ID.sessionA });
    });

    it('refuses a second-tenant principal on either school', async () => {
      const { exams, double } = await buildWorld();
      for (const id of [ID.sessionA, ID.sessionB]) {
        await expect(
          exams.createTimetableEntry(entryDto(id), adminT2()),
        ).rejects.toThrow(NotFoundException);
      }
      expect(double.writes).toEqual([]);
    });
  });

  describe('GET exams/sessions/:id/timetable', () => {
    it('lists own-school entries, refuses a sibling school with 404', async () => {
      const { exams } = await buildWorld();
      const own = await exams.getTimetable(ID.sessionA, adminA());
      expect(own.map((e) => e.id)).toEqual([ID.entryA]);
      await expect(exams.getTimetable(ID.sessionB, adminA())).rejects.toThrow(
        NotFoundException,
      );
    });

    it('a tenant-wide admin reads either school; tenant 2 reads neither', async () => {
      const { exams } = await buildWorld();
      await expect(
        exams.getTimetable(ID.sessionB, tenantAdmin()),
      ).resolves.toHaveLength(1);
      await expect(exams.getTimetable(ID.sessionA, adminT2())).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('POST exams/seating/generate', () => {
    it('refuses a sibling-school entry with 404 and leaves its seating intact', async () => {
      const { exams, double } = await buildWorld();
      await expect(
        exams.generateSeating(seatingDto(ID.entryB, [ID.studentB]), adminA()),
      ).rejects.toThrow(NotFoundException);
      expect(double.writes).toEqual([]);
      expect(seatsOf(double.tables.exam_seating, ID.entryB)).toEqual([
        ID.studentB,
      ]);
    });

    it('never seats a sibling-school learner on an own-school entry', async () => {
      const { exams, double } = await buildWorld();
      await expect(
        exams.generateSeating(
          seatingDto(ID.entryA, [ID.studentA, ID.studentB]),
          adminA(),
        ),
      ).rejects.toThrow(NotFoundException);
      expect(double.writes).toEqual([]);
      expect(seatsOf(double.tables.exam_seating, ID.entryA)).toEqual([
        ID.studentA,
      ]);
    });

    it('refuses a second-tenant principal', async () => {
      const { exams, double } = await buildWorld();
      await expect(
        exams.generateSeating(seatingDto(ID.entryA, [ID.studentA]), adminT2()),
      ).rejects.toThrow(NotFoundException);
      expect(double.writes).toEqual([]);
    });
  });

  describe('GET exams/timetable/:id/seating', () => {
    it('reads own-school seating, refuses a sibling school with 404', async () => {
      const { exams } = await buildWorld();
      const own = await exams.getSeating(ID.entryA, adminA());
      expect(own.map((s) => s.student_id)).toEqual([ID.studentA]);
      await expect(exams.getSeating(ID.entryB, adminA())).rejects.toThrow(
        NotFoundException,
      );
      await expect(exams.getSeating(ID.entryA, adminT2())).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('GET exams/student/:studentId/seating', () => {
    it('a teacher of school A reads an own-school learner, 404 for school B', async () => {
      const { exams } = await buildWorld();
      const own = await exams.getStudentSeating(
        ID.studentA,
        undefined,
        teacherA(),
      );
      expect(own).toHaveLength(1);
      await expect(
        exams.getStudentSeating(ID.studentB, undefined, teacherA()),
      ).rejects.toThrow(NotFoundException);
    });

    it('answers a sibling-school learner like an unknown learner', async () => {
      const { exams } = await buildWorld();
      const other = await exams
        .getStudentSeating(ID.studentB, undefined, teacherA())
        .catch((e: unknown) => e);
      const unknown = await exams
        .getStudentSeating(ID.unknown, undefined, teacherA())
        .catch((e: unknown) => e);
      expect((other as NotFoundException).getResponse()).toEqual(
        (unknown as NotFoundException).getResponse(),
      );
    });

    it('a tenant-wide admin reads either school; tenant 2 reads neither', async () => {
      const { exams } = await buildWorld();
      await expect(
        exams.getStudentSeating(ID.studentB, undefined, tenantAdmin()),
      ).resolves.toHaveLength(1);
      await expect(
        exams.getStudentSeating(ID.studentA, undefined, adminT2()),
      ).rejects.toThrow(NotFoundException);
    });

    it('the route also runs StudentSchoolScopeGuard (teacher relationship rule)', () => {
      const guards: unknown[] =
        Reflect.getMetadata(
          GUARDS_METADATA,
          ExamsController.prototype.getStudentSeating,
        ) ?? [];
      expect(guards).toContain(StudentSchoolScopeGuard);
    });
  });
});
