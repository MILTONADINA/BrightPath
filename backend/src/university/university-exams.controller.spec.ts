import { Test, TestingModule } from '@nestjs/testing';
import { UniversityExamsController } from './university-exams.controller';
import { UniversityExamVenuesController } from './university-exam-venues.controller';
import { UniversityExamsService } from './university-exams.service';
import { UniversityExamVenuesService } from './university-exam-venues.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ForbiddenException } from '@nestjs/common';
import { universityTestRequest } from './university-test-context.spec-helper';

describe('UniversityExamsController', () => {
  // Venues/invigilators moved to UniversityExamVenuesController (god-files
  // split); merged below so the existing controller.<venueMethod>() tests pass.
  let controller: UniversityExamsController & UniversityExamVenuesController;

  const exams = {
    listPeriods: jest.fn(),
    listTimetable: jest.fn(),
    createPeriod: jest.fn(),
    listRegistrations: jest.fn(),
    createRegistration: jest.fn(),
    createTimetableEntry: jest.fn(),
  };
  const venues = {
    listVenues: jest.fn(),
    createVenue: jest.fn(),
    assignInvigilator: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UniversityExamsController, UniversityExamVenuesController],
      providers: [
        { provide: UniversityExamsService, useValue: exams },
        { provide: UniversityExamVenuesService, useValue: venues },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const _examsCtrl = module.get(UniversityExamsController);
    const _venuesCtrl = module.get(UniversityExamVenuesController);
    controller = Object.assign(
      Object.create(null),
      _examsCtrl,
      _venuesCtrl,
    ) as UniversityExamsController & UniversityExamVenuesController;
    for (const ctrl of [_examsCtrl, _venuesCtrl]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = universityTestRequest('t1', 'u1');

  it('listPeriods delegates with the JWT subject + semesterId', async () => {
    exams.listPeriods.mockResolvedValue([{ id: 'p1' }]);
    expect(await controller.listPeriods(req, 's1')).toEqual([{ id: 'p1' }]);
    expect(exams.listPeriods).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't1', userId: 'u1' }),
      's1',
    );
  });

  it('listTimetable delegates with the JWT subject + examPeriodId', async () => {
    exams.listTimetable.mockResolvedValue([{ id: 'tt1' }]);
    expect(await controller.listTimetable(req, 'p1')).toEqual([{ id: 'tt1' }]);
    expect(exams.listTimetable).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't1', userId: 'u1' }),
      'p1',
    );
  });

  it('createPeriod delegates with the JWT subject', async () => {
    exams.createPeriod.mockResolvedValue({ id: 'p1' });
    const dto: any = { semester_id: 's1', name: 'Sem' };
    expect(await controller.createPeriod(dto, req)).toEqual({ id: 'p1' });
    expect(exams.createPeriod).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't1', userId: 'u1' }),
      dto,
    );
  });

  it('listRegistrations delegates with the query', async () => {
    exams.listRegistrations.mockResolvedValue([]);
    const q: any = { examPeriodId: 'p1' };
    expect(await controller.listRegistrations(q, req)).toEqual([]);
    expect(exams.listRegistrations).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't1', userId: 'u1' }),
      q,
    );
  });

  it('createRegistration delegates with the dto', async () => {
    exams.createRegistration.mockResolvedValue({ id: 'r1' });
    const dto: any = { exam_period_id: 'p1', course_registration_id: 'cr1' };
    expect(await controller.createRegistration(dto, req)).toEqual({ id: 'r1' });
    expect(exams.createRegistration).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't1', userId: 'u1' }),
      dto,
    );
  });

  it('createTimetableEntry delegates with the dto', async () => {
    exams.createTimetableEntry.mockResolvedValue({ id: 'tt1' });
    const dto: any = { exam_period_id: 'p1', course_offering_id: 'co1' };
    expect(await controller.createTimetableEntry(dto, req)).toEqual({
      id: 'tt1',
    });
    expect(exams.createTimetableEntry).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't1', userId: 'u1' }),
      dto,
    );
  });

  it('listVenues delegates to the venues service', async () => {
    venues.listVenues.mockResolvedValue([]);
    expect(await controller.listVenues(req)).toEqual([]);
    expect(venues.listVenues).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't1', userId: 'u1' }),
    );
  });

  it('createVenue delegates to the venues service', async () => {
    venues.createVenue.mockResolvedValue({ id: 'v1' });
    const dto: any = { venue_name: 'Hall', capacity: 100 };
    expect(await controller.createVenue(dto, req)).toEqual({ id: 'v1' });
    expect(venues.createVenue).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't1', userId: 'u1' }),
      dto,
    );
  });

  it('assignInvigilator delegates to the venues service', async () => {
    venues.assignInvigilator.mockResolvedValue({ id: 'i1' });
    const dto: any = { tertiary_exam_timetable_id: 'tt1', staff_id: 'st1' };
    expect(await controller.assignInvigilator(dto, req)).toEqual({ id: 'i1' });
    expect(venues.assignInvigilator).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't1', userId: 'u1' }),
      dto,
    );
  });

  it('fails closed when the JWT/guard context is absent', async () => {
    exams.createPeriod.mockResolvedValue({});
    venues.listVenues.mockResolvedValue([]);
    expect(() => controller.createPeriod({} as any, {} as any)).toThrow(
      ForbiddenException,
    );
    expect(() => controller.listVenues({} as any)).toThrow(ForbiddenException);
    expect(exams.createPeriod).not.toHaveBeenCalled();
    expect(venues.listVenues).not.toHaveBeenCalled();
  });
});
