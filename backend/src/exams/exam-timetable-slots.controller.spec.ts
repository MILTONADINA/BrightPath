import { ListExamSlotsQueryDto } from './dto/exam-timetable-slots.dto';
import { requestFixture } from '../../test/request-fixture';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ExamTimetableSlotsController } from './exam-timetable-slots.controller';
import { ExamTimetableSlotsService } from './exam-timetable-slots.service';
import { PracticeTestResultsService } from './practice-test-results.service';
import { PracticeTestsService } from './practice-tests.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('ExamTimetableSlotsController', () => {
  let controller: ExamTimetableSlotsController;

  const slots = {
    list: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };
  const practice = { submit: jest.fn() };
  const practiceTests = { list: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ExamTimetableSlotsController],
      providers: [
        { provide: ExamTimetableSlotsService, useValue: slots },
        { provide: PracticeTestResultsService, useValue: practice },
        { provide: PracticeTestsService, useValue: practiceTests },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ExamTimetableSlotsController);
  });

  afterEach(() => jest.clearAllMocks());

  const SCOPE = { tenantWide: false, organizationIds: ['org-1'] };
  const req: any = { user: { sub: 'u1' }, organizationScope: SCOPE };

  it('listSlots delegates with the query', async () => {
    slots.list.mockResolvedValue([]);
    const q: any = { term_id: 't1' };
    expect(await controller.listSlots(q, req)).toEqual([]);
    expect(slots.list).toHaveBeenCalledWith('u1', q, SCOPE);
  });

  it('createSlot delegates with the dto', async () => {
    slots.create.mockResolvedValue({ id: 's1' });
    const dto: any = { term_id: 't1', course_id: 'c1' };
    expect(await controller.createSlot(dto, req)).toEqual({ id: 's1' });
    expect(slots.create).toHaveBeenCalledWith('u1', dto, SCOPE, []);
  });

  it('updateSlot delegates with the slot id and dto', async () => {
    slots.update.mockResolvedValue({ id: 's1' });
    const dto: any = { venue: 'Hall B' };
    expect(await controller.updateSlot('s1', dto, req)).toEqual({ id: 's1' });
    expect(slots.update).toHaveBeenCalledWith('u1', 's1', dto, SCOPE);
  });

  it('deleteSlot delegates with the slot id', async () => {
    slots.remove.mockResolvedValue({ success: true });
    expect(await controller.deleteSlot('s1', req)).toEqual({ success: true });
    expect(slots.remove).toHaveBeenCalledWith('u1', 's1', SCOPE);
  });

  it('submitPracticeResult delegates to the practice service', async () => {
    practice.submit.mockResolvedValue({ id: 'r1' });
    const dto: any = { examType: 'kcse', studentId: 'stu1', score: 80 };
    expect(await controller.submitPracticeResult(dto, req)).toEqual({
      id: 'r1',
    });
    expect(practice.submit).toHaveBeenCalledWith('u1', dto, SCOPE);
  });

  it('listPracticeTests delegates with the caller sub and subject filter', async () => {
    practiceTests.list.mockResolvedValue([{ id: 'm1' }]);
    const q: any = { examType: 'KCPE', subject: 'mathematics' };
    expect(await controller.listPracticeTests(q, req)).toEqual([{ id: 'm1' }]);
    expect(practiceTests.list).toHaveBeenCalledWith('u1', 'mathematics');
  });

  it('listPracticeTests passes undefined subject when omitted', async () => {
    practiceTests.list.mockResolvedValue([]);
    await controller.listPracticeTests({ examType: 'BECE' } as any, req);
    expect(practiceTests.list).toHaveBeenCalledWith('u1', undefined);
  });

  it('guards submitPracticeResult with ParentChildGuard (per-student write IDOR)', () => {
    const guards = Reflect.getMetadata(
      '__guards__',
      ExamTimetableSlotsController.prototype.submitPracticeResult,
    );
    expect(guards).toContain(ParentChildGuard);
  });

  it('refuses with 401 when the JWT has no sub', async () => {
    slots.list.mockResolvedValue([]);
    await expect(
      Promise.resolve().then(() =>
        controller.listSlots(new ListExamSlotsQueryDto(), requestFixture({})),
      ),
    ).rejects.toThrow(UnauthorizedException);
    expect(slots.list).not.toHaveBeenCalled();
  });
});
