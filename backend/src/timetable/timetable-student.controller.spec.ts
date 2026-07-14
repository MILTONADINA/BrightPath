import { Test, TestingModule } from '@nestjs/testing';
import { TimetableStudentController } from './timetable-student.controller';
import { TimetableStudentService } from './timetable-student.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('TimetableStudentController', () => {
  let controller: TimetableStudentController;
  const service = { getStudentSchedule: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TimetableStudentController],
      providers: [{ provide: TimetableStudentService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(TimetableStudentController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates to the service with req.user.sub and studentId', async () => {
    const rows = [{ id: 'te1' }];
    service.getStudentSchedule.mockResolvedValue(rows);
    const req = { user: { sub: 'user-1' } } as any;
    const result = await controller.getStudentSchedule('student-1', req);
    expect(service.getStudentSchedule).toHaveBeenCalledWith(
      'user-1',
      'student-1',
    );
    expect(result).toEqual(rows);
  });
});
