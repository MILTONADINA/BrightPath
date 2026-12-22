import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  CreateExamSlotDto,
  ListExamSlotsQueryDto,
  SubmitPracticeTestResultDto,
  UpdateExamSlotDto,
} from './dto/exam-timetable-slots.dto';
import {
  AssignInvigilatorDto,
  CompletenessQueryDto,
  ExamReportStatsQueryDto,
  GeneratePdfReportDto,
  MissingGradesQueryDto,
} from './dto/exams.dto';
import {
  ID,
  SCHOOL_A,
  SCHOOL_B,
  SCHOOL_T2,
  adminA,
  adminAB,
  adminT2,
  buildWorld,
  tenantAdmin,
} from './exams-cross-school.world.spec-helper';

/**
 * SEC-009 / AZ-003 (invigilators, staff schedule, reports) and the sibling
 * completeness routes: the same tenant-only queries, now school-scoped.
 */
const assign = (entryId: string, staffId: string) =>
  Object.assign(new AssignInvigilatorDto(), {
    exam_timetable_entry_id: entryId,
    staff_id: staffId,
    room: 'Hall',
  });

const query = <T extends object>(ctor: new () => T, fields: Partial<T>): T =>
  Object.assign(new ctor(), fields);

describe('exams operations — invigilators (AZ-003)', () => {
  it('refuses a sibling-school entry or staff member with 404 and writes nothing', async () => {
    const { operations, double } = await buildWorld();
    await expect(
      operations.assignInvigilator(assign(ID.entryB, ID.staffA), adminA()),
    ).rejects.toThrow(NotFoundException);
    await expect(
      operations.assignInvigilator(assign(ID.entryA, ID.staffB), adminA()),
    ).rejects.toThrow(NotFoundException);
    expect(double.writes).toEqual([]);
  });

  it('assigns an own-school staff member to an own-school entry', async () => {
    const { operations } = await buildWorld();
    await expect(
      operations.assignInvigilator(assign(ID.entryA, ID.staffA), adminA()),
    ).resolves.toMatchObject({ exam_timetable_entry_id: ID.entryA });
  });

  it('lists invigilators of an own-school entry; sibling school and tenant 2 are 404', async () => {
    const { operations } = await buildWorld();
    const own = await operations.getInvigilatorAssignments(ID.entryA, adminA());
    expect(own.map((r) => r.staff_id)).toEqual([ID.staffA]);
    await expect(
      operations.getInvigilatorAssignments(ID.entryB, adminA()),
    ).rejects.toThrow(NotFoundException);
    await expect(
      operations.getInvigilatorAssignments(ID.entryA, adminT2()),
    ).rejects.toThrow(NotFoundException);
  });

  it('shows a staff schedule only for own-school staff', async () => {
    const { operations } = await buildWorld();
    const own = await operations.getStaffSchedule(
      ID.staffA,
      ID.sessionA,
      adminA(),
    );
    expect(own).toHaveLength(1);
    await expect(
      operations.getStaffSchedule(ID.staffB, ID.sessionB, adminA()),
    ).rejects.toThrow(NotFoundException);
    await expect(
      operations.getStaffSchedule(ID.staffA, ID.sessionA, adminT2()),
    ).rejects.toThrow(NotFoundException);
  });

  it('a tenant-wide admin reads either school', async () => {
    const { operations } = await buildWorld();
    await expect(
      operations.getInvigilatorAssignments(ID.entryB, tenantAdmin()),
    ).resolves.toHaveLength(1);
  });
});

describe('exams operations — reports (AZ-003)', () => {
  const stats = query(ExamReportStatsQueryDto, { term_id: 'term-1' });

  it('bounds the stats aggregate to the caller school', async () => {
    const { operations, double } = await buildWorld();
    await operations.getExamReportStats(adminA(), stats);
    const sql = double.raw.join('\n');
    expect(sql).toContain('organization_id');
    expect(sql).toContain(SCHOOL_A);
    expect(sql).not.toContain(SCHOOL_B);
  });

  it('adds no school bound for a tenant-wide admin', async () => {
    const { operations, double } = await buildWorld();
    await operations.getExamReportStats(tenantAdmin(), stats);
    expect(double.raw.join('\n')).not.toContain('organization_id');
  });

  it('the PDF report sees only own-school assessments and learners', async () => {
    const { operations, double, pdf } = await buildWorld();
    const seen = jest.spyOn(pdf, 'createExamPdf');
    await operations.generatePdfReport(
      adminA(),
      query(GeneratePdfReportDto, { term_id: 'term-1' }),
    );
    const data = seen.mock.calls[0][0];
    expect(data.assessments.map((a) => a.id)).toEqual(['ass-a']);
    expect(data.grades.map((g) => Reflect.get(g, 'student_id'))).toEqual([
      ID.studentA,
    ]);
    expect(double.raw.join('\n')).toContain(SCHOOL_A);
    expect(double.raw.join('\n')).not.toContain(SCHOOL_B);
  });

  it('answers a PDF request for sibling-school class data with 404', async () => {
    const { operations } = await buildWorld();
    const result = operations.generatePdfReport(
      adminA(),
      query(GeneratePdfReportDto, { term_id: 'term-1', class_id: 'class-b' }),
    );
    await expect(result).rejects.toThrow(NotFoundException);
  });
});

describe('exams completeness — school scope (same class as AZ-003)', () => {
  it('lists only own-school classes and sections', async () => {
    const { completeness } = await buildWorld();
    const classes = await completeness.getClasses(adminA());
    expect(classes.map((c) => c.id)).toEqual(['class-a']);
    const sections = await completeness.getClassSections(adminA());
    expect(sections.map((c) => c.id)).toEqual(['cs-a']);
  });

  it('bounds the completeness aggregate to the caller school', async () => {
    const { completeness, double } = await buildWorld();
    await completeness.getGradeCompleteness(
      adminA(),
      query(CompletenessQueryDto, { term_id: 'term-1' }),
    );
    const sql = double.raw.join('\n');
    expect(sql).toContain(SCHOOL_A);
    expect(sql).not.toContain(SCHOOL_B);
  });

  it('missing grades: sibling-school assessment is 404; sibling roster is empty', async () => {
    const { completeness } = await buildWorld();
    const missing = (assessmentId: string, section: string) =>
      completeness.getMissingGrades(
        adminA(),
        query(MissingGradesQueryDto, {
          assessment_id: assessmentId,
          subject_id: 'subject-1',
          class_section_id: section,
        }),
      );
    await expect(missing('ass-b', 'cs-b')).rejects.toThrow(NotFoundException);
    await expect(missing('ass-a', 'cs-a')).resolves.toEqual([]);
    // Own assessment pointed at a sibling-school section: no foreign roster.
    await expect(missing('ass-a', 'cs-b')).rejects.toThrow(NotFoundException);
  });
});

describe('exam timetable slots — school scope (INV-TENANCY-034 sweep)', () => {
  const list = query(ListExamSlotsQueryDto, {});
  const slot = (fields: Partial<CreateExamSlotDto> = {}) =>
    query(CreateExamSlotDto, {
      term_id: 'term-1',
      course_id: 'course-1',
      exam_date: '2026-06-02',
      start_time: '09:00',
      end_time: '11:00',
      venue: 'New hall',
      ...fields,
    });
  const edit = (fields: Partial<UpdateExamSlotDto>) =>
    query(UpdateExamSlotDto, fields);

  it('lists only own-school slots; an unfiled slot is tenant-wide only', async () => {
    const { slots } = await buildWorld();
    const own = await slots.listSlots(list, adminA());
    expect(own.map((s) => s.id)).toEqual([ID.slotA]);
    const all = await slots.listSlots(list, tenantAdmin());
    expect(all.map((s) => s.id).sort()).toEqual(
      [ID.slotA, ID.slotB, ID.slotUnfiled].sort(),
    );
    await expect(slots.listSlots(list, adminT2())).resolves.toEqual([]);
  });

  it('a sibling-school or unfiled slot cannot be edited or deleted (404, no write)', async () => {
    const { slots, double } = await buildWorld();
    for (const id of [ID.slotB, ID.slotUnfiled]) {
      await expect(
        slots.updateSlot(id, edit({ venue: 'Moved' }), adminA()),
      ).rejects.toThrow(NotFoundException);
      await expect(slots.deleteSlot(id, adminA())).rejects.toThrow(
        NotFoundException,
      );
    }
    expect(double.writes).toEqual([]);
    expect(double.tables.exam_timetable_slots[1].venue).toBe('Hall slot-b');
  });

  it('edits and deletes an own-school slot', async () => {
    const { slots } = await buildWorld();
    await expect(
      slots.updateSlot(ID.slotA, edit({ venue: 'Moved' }), adminA()),
    ).resolves.toMatchObject({ id: ID.slotA, venue: 'Moved' });
    await expect(slots.deleteSlot(ID.slotA, adminA())).resolves.toEqual({
      success: true,
    });
  });

  it('refuses a sibling-school invigilator on create and edit (404, no write)', async () => {
    const { slots, double } = await buildWorld();
    await expect(
      slots.createSlot(slot({ invigilator_id: ID.staffB }), adminA()),
    ).rejects.toThrow(NotFoundException);
    await expect(
      slots.updateSlot(ID.slotA, edit({ invigilator_id: ID.staffB }), adminA()),
    ).rejects.toThrow(NotFoundException);
    // A tenant-wide caller still cannot put school-B staff on a school-A slot.
    await expect(
      slots.updateSlot(
        ID.slotA,
        edit({ invigilator_id: ID.staffB }),
        tenantAdmin(),
      ),
    ).rejects.toThrow(NotFoundException);
    expect(double.writes).toEqual([]);
  });

  it('files a new slot under the caller school, with an own-school invigilator', async () => {
    const { slots } = await buildWorld();
    await expect(
      slots.createSlot(slot({ invigilator_id: ID.staffA }), adminA()),
    ).resolves.toMatchObject({
      organization_id: SCHOOL_A,
      invigilator_id: ID.staffA,
    });
  });

  it('a caller of several schools must name one it holds', async () => {
    const { slots, double } = await buildWorld();
    await expect(slots.createSlot(slot(), adminAB())).rejects.toThrow(
      ForbiddenException,
    );
    const named = (org: string) => ({
      ...adminAB(),
      headers: { 'x-organization-id': org },
    });
    await expect(slots.createSlot(slot(), named(SCHOOL_T2))).rejects.toThrow(
      NotFoundException,
    );
    expect(double.writes).toEqual([]);
    await expect(
      slots.createSlot(slot(), named(SCHOOL_B)),
    ).resolves.toMatchObject({ organization_id: SCHOOL_B });
  });
});

describe('practice-test results — school scope (INV-TENANCY-034 sweep)', () => {
  const result = (studentId: string) =>
    query(SubmitPracticeTestResultDto, {
      examType: 'kcse',
      studentId,
      score: 70,
    });

  it('refuses a sibling-school or foreign-tenant learner with 404 and writes nothing', async () => {
    const { slots, double } = await buildWorld();
    await expect(
      slots.submitPracticeResult(result(ID.studentB), adminA()),
    ).rejects.toThrow(NotFoundException);
    await expect(
      slots.submitPracticeResult(result(ID.studentT2), adminA()),
    ).rejects.toThrow(NotFoundException);
    expect(double.writes).toEqual([]);
  });

  it('answers 404 to a tenant-wide caller for a foreign-tenant learner', async () => {
    const { slots, double } = await buildWorld();
    await expect(
      slots.submitPracticeResult(result(ID.studentT2), tenantAdmin()),
    ).rejects.toThrow(NotFoundException);
    expect(double.writes).toEqual([]);
  });

  it('refuses owner-gated content for an own-school learner without writing', async () => {
    const { slots, double } = await buildWorld();
    await expect(
      slots.submitPracticeResult(result(ID.studentA), adminA()),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'EXAMS.PRACTICE_CATALOGUE.NOT_AVAILABLE',
      }),
    });
    expect(double.writes).toEqual([]);
  });
});
