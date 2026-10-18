import { Test, TestingModule } from '@nestjs/testing';
import { UniversityExamInvigilatorsReadController } from './university-exam-invigilators-read.controller';
import { UniversityExamInvigilatorsReadService } from './university-exam-invigilators-read.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ForbiddenException } from '@nestjs/common';
import { universityTestRequest } from './university-test-context.spec-helper';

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
    const req: any = universityTestRequest('t1', 'u1');

    const result = await controller.listInvigilators('tt1', req);

    expect(service.listInvigilators).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't1', userId: 'u1' }),
      'tt1',
    );
    expect(result).toEqual([]);
  });

  it('fails closed when the guard context is absent', async () => {
    service.listInvigilators.mockResolvedValue([]);
    expect(() => controller.listInvigilators(undefined, {} as any)).toThrow(
      ForbiddenException,
    );
    expect(service.listInvigilators).not.toHaveBeenCalled();
  });
});
