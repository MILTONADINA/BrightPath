import { requestFixture } from '../../test/request-fixture';
import { AutoEnrollCoreDto } from './dto/auto-enroll-core.dto';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { BillingSubjectEnrollmentController } from './billing-subject-enrollment.controller';
import { BillingSubjectEnrollmentService } from './billing-subject-enrollment.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('BillingSubjectEnrollmentController', () => {
  let controller: BillingSubjectEnrollmentController;
  const svc = { autoEnrollCore: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BillingSubjectEnrollmentController],
      providers: [{ provide: BillingSubjectEnrollmentService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(BillingSubjectEnrollmentController);
  });

  afterEach(() => jest.clearAllMocks());

  it('autoEnrollCore delegates with the caller sub and student id', () => {
    svc.autoEnrollCore.mockReturnValue({ enrolled: 5 });
    const organizationScope = {
      tenantWide: false,
      organizationIds: ['school-a'],
    };
    const req: any = { user: { sub: 'u1' }, organizationScope };
    expect(controller.autoEnrollCore(req, 'stu1', {} as any)).toEqual({
      enrolled: 5,
    });
    expect(svc.autoEnrollCore).toHaveBeenCalledWith(
      'u1',
      'stu1',
      organizationScope,
    );
  });

  it('falls back to an empty subject when the JWT user is absent', async () => {
    svc.autoEnrollCore.mockReturnValue({ enrolled: 0 });
    await expect(async () =>
      controller.autoEnrollCore(
        requestFixture({}),
        'stu1',
        new AutoEnrollCoreDto(),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.autoEnrollCore).not.toHaveBeenCalled();
  });
});
