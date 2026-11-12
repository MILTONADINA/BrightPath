import { Test, TestingModule } from '@nestjs/testing';
import { UniversityExamInvigilatorsReadController } from './university-exam-invigilators-read.controller';
import { UniversityExamInvigilatorsReadService } from './university-exam-invigilators-read.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ForbiddenException } from '@nestjs/common';
import { universityTestRequest } from './university-test-context.spec-helper';
import { ListInvigilatorsQueryDto } from './dto/university-exam-invigilator-list.dto';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';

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

    const result = await controller.listInvigilators(
      plainToInstance(ListInvigilatorsQueryDto, { timetableId: 'tt1' }),
      req,
    );

    expect(service.listInvigilators).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't1', userId: 'u1' }),
      'tt1',
      undefined,
    );
    expect(result).toEqual([]);
  });

  it('WIRE-INVIGILATOR-STATES passes the lifecycle status filter to the service', async () => {
    service.listInvigilators.mockResolvedValue([]);
    const req: any = universityTestRequest('t1', 'u1');

    await controller.listInvigilators(
      plainToInstance(ListInvigilatorsQueryDto, { status: 'confirmed' }),
      req,
    );

    expect(service.listInvigilators).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't1' }),
      undefined,
      'confirmed',
    );
  });

  it('WIRE-INVIGILATOR-STATES refuses a status outside the lifecycle vocabulary', async () => {
    const dto = plainToInstance(ListInvigilatorsQueryDto, {
      status: 'accepted',
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toEqual(['status']);
  });

  it('fails closed when the guard context is absent', async () => {
    service.listInvigilators.mockResolvedValue([]);
    expect(() =>
      controller.listInvigilators(new ListInvigilatorsQueryDto(), {} as any),
    ).toThrow(ForbiddenException);
    expect(service.listInvigilators).not.toHaveBeenCalled();
  });
});
