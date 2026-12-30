import { NotFoundException } from '@nestjs/common';
import {
  CompletenessQueryDto,
  ExamReportStatsQueryDto,
  GeneratePdfReportDto,
  MissingGradesQueryDto,
  GenerateSeatingDto,
} from './dto/exams.dto';
import { ListExamSlotsQueryDto } from './dto/exam-timetable-slots.dto';
import {
  ID,
  T1,
  adminA,
  buildWorld,
} from './exams-cross-school.world.spec-helper';

const query = <T extends object>(ctor: new () => T, fields: Partial<T>): T =>
  Object.assign(new ctor(), fields);

describe('verifier: individual explicit filters', () => {
  it.each([
    { term_id: ID.unknown },
    { class_id: 'class-b' },
    { course_id: 'subject-t2' },
  ])('refuses a PDF filter %j', async (fields) => {
    const { operations } = await buildWorld();
    await expect(
      operations.generatePdfReport(
        adminA(),
        query(GeneratePdfReportDto, { term_id: 'term-1', ...fields }),
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it.each([
    { term_id: ID.unknown },
    { class_id: 'class-b' },
    { subject_id: 'subject-t2' },
  ])('refuses a stats filter %j', async (fields) => {
    const { operations } = await buildWorld();
    await expect(
      operations.getExamReportStats(
        adminA(),
        query(ExamReportStatsQueryDto, { term_id: 'term-1', ...fields }),
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it.each([{ class_section_id: 'cs-b' }, { subject_id: 'subject-t2' }])(
    'refuses a missing-grade filter %j',
    async (fields) => {
      const { completeness } = await buildWorld();
      await expect(
        completeness.getMissingGrades(
          adminA(),
          query(MissingGradesQueryDto, {
            assessment_id: 'ass-a',
            subject_id: 'subject-1',
            class_section_id: 'cs-a',
            ...fields,
          }),
        ),
      ).rejects.toThrow(NotFoundException);
    },
  );

  it('refuses an explicitly supplied learner-seating session', async () => {
    const { exams } = await buildWorld();
    await expect(
      exams.getStudentSeating(ID.studentA, ID.sessionB, adminA()),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('verifier: explicit out-of-scope identifiers are uniform 404', () => {
  it('rejects explicitly supplied out-of-scope seating learners before any write', async () => {
    const { exams, double } = await buildWorld();
    await expect(
      exams.generateSeating(
        query(GenerateSeatingDto, {
          exam_timetable_entry_id: ID.entryA,
          student_ids: [ID.studentA, ID.studentB],
          rooms: [{ name: 'Hall', capacity: 10, rows: 2, columns: 5 }],
        }),
        adminA(),
      ),
    ).rejects.toThrow(NotFoundException);
    expect(double.writes).toEqual([]);
  });

  it('validates staff-schedule and learner-seating session filters', async () => {
    const { operations, exams } = await buildWorld();
    for (const session of [ID.sessionB, ID.sessionT2, ID.unknown]) {
      await expect(
        operations.getStaffSchedule(ID.staffA, session, adminA()),
      ).rejects.toThrow(NotFoundException);
      await expect(
        exams.getStudentSeating(ID.studentA, session, adminA()),
      ).rejects.toThrow(NotFoundException);
    }
  });

  it('validates PDF and stats class, term and subject filters', async () => {
    const { operations } = await buildWorld();
    for (const fields of [
      { class_id: 'class-b' },
      { class_id: ID.unknown },
      { term_id: ID.unknown },
      { course_id: 'subject-t2' },
    ]) {
      await expect(
        operations.generatePdfReport(
          adminA(),
          query(GeneratePdfReportDto, { term_id: 'term-1', ...fields }),
        ),
      ).rejects.toThrow(NotFoundException);
    }
    for (const fields of [
      { class_id: 'class-b' },
      { term_id: ID.unknown },
      { subject_id: 'subject-t2' },
    ]) {
      await expect(
        operations.getExamReportStats(
          adminA(),
          query(ExamReportStatsQueryDto, { term_id: 'term-1', ...fields }),
        ),
      ).rejects.toThrow(NotFoundException);
    }
  });

  it('validates completeness term, missing-grade section and subject filters', async () => {
    const { completeness } = await buildWorld();
    await expect(
      completeness.getGradeCompleteness(
        adminA(),
        query(CompletenessQueryDto, { term_id: ID.unknown }),
      ),
    ).rejects.toThrow(NotFoundException);
    for (const fields of [
      { class_section_id: 'cs-b' },
      { class_section_id: ID.unknown },
      { subject_id: 'subject-t2' },
    ]) {
      await expect(
        completeness.getMissingGrades(
          adminA(),
          query(MissingGradesQueryDto, {
            assessment_id: 'ass-a',
            subject_id: 'subject-1',
            class_section_id: 'cs-a',
            ...fields,
          }),
        ),
      ).rejects.toThrow(NotFoundException);
    }
  });

  it('validates an explicitly supplied slot term', async () => {
    const { slots } = await buildWorld();
    await expect(
      slots.listSlots(
        query(ListExamSlotsQueryDto, { term_id: ID.unknown }),
        adminA(),
      ),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('verifier: independently scope joined people', () => {
  it('scopes learners independently in stats and completeness SQL', async () => {
    const { operations, completeness, double } = await buildWorld();
    await operations.getExamReportStats(
      adminA(),
      query(ExamReportStatsQueryDto, { term_id: 'term-1' }),
    );
    await completeness.getGradeCompleteness(
      adminA(),
      query(CompletenessQueryDto, { term_id: 'term-1' }),
    );
    expect(double.raw).toHaveLength(2);
    for (const sql of double.raw) {
      expect(sql).toContain('FROM students ep');
      expect(sql).toContain('ep.organization_id = ANY(');
      expect(sql).toContain('ep.tenant_id =');
    }
  });

  it('never returns a foreign-school or foreign-tenant learner on an own-school entry', async () => {
    const { exams, double } = await buildWorld();
    for (const student of [ID.studentB, ID.studentT2]) {
      double.tables.exam_seating.push({
        id: student,
        tenant_id: T1,
        exam_timetable_entry_id: ID.entryA,
        student_id: student,
      });
    }
    const result = await exams.getSeating(ID.entryA, adminA());
    expect(result.map((r) => r.student_id)).toEqual([ID.studentA]);
  });

  it('never returns foreign-school staff on an own-school entry', async () => {
    const { operations, double } = await buildWorld();
    double.tables.invigilator_assignments.push({
      id: 'bad-staff',
      tenant_id: T1,
      exam_timetable_entry_id: ID.entryA,
      staff_id: ID.staffB,
    });
    const result = await operations.getInvigilatorAssignments(
      ID.entryA,
      adminA(),
    );
    expect(result.map((r) => r.staff_id)).toEqual([ID.staffA]);
  });
});
