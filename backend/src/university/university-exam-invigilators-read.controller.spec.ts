import { Test, TestingModule } from '@nestjs/testing';
import { UniversityExamInvigilatorsReadController } from './university-exam-invigilators-read.controller';
import { UniversityExamInvigilatorsReadService } from './university-exam-invigilators-read.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('UniversityExamInvigilatorsReadController', () => {
  let controller: UniversityExamInvigilatorsReadController;
  const service = { listInvigilators: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UniversityExamInvigilatorsReadController],
      providers: [
        { provide: UniversityExamInvigilatorsReadService, useValue: service },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(UniversityExamInvigilatorsReadController);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates with the JWT subject and timetableId filter', async () => {
    service.listInvigilators.mockResolvedValue([]);
    const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

    const result = await controller.listInvigilators('tt1', req);

    expect(service.listInvigilators).toHaveBeenCalledWith('u1', 'tt1');
    expect(result).toEqual([]);
  });

  it('passes undefined filter and empty user id when absent', async () => {
    service.listInvigilators.mockResolvedValue([]);
    await controller.listInvigilators(undefined, {} as any);
    expect(service.listInvigilators).toHaveBeenCalledWith('', undefined);
  });
});
