import { Test, TestingModule } from '@nestjs/testing';
import { MiscGuardianVerifyController } from './misc-guardian-verify.controller';
import { MiscGuardianVerifyService } from './misc-guardian-verify.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('MiscGuardianVerifyController', () => {
  let controller: MiscGuardianVerifyController;
  const service = {
    createVerification: jest.fn(),
    sendOtp: jest.fn(),
    validateOtp: jest.fn(),
  };
  const user = { sub: 'u1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MiscGuardianVerifyController],
      providers: [{ provide: MiscGuardianVerifyService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MiscGuardianVerifyController);
  });

  afterEach(() => jest.clearAllMocks());

  it('create delegates to createVerification with the dto', () => {
    service.createVerification.mockReturnValue({ id: 'v1' });
    const dto: any = { studentId: 's1', guardianId: 'g1' };
    expect(controller.create(dto, user)).toEqual({ id: 'v1' });
    expect(service.createVerification).toHaveBeenCalledWith('u1', dto);
  });

  it('sendOtp delegates with the dto and returns only a non-secret success flag (no code)', () => {
    service.sendOtp.mockReturnValue({ success: true });
    const dto: any = {
      parent_id: 'p1',
      student_id: 's1',
      method: 'phone',
    };
    const res = controller.sendOtp(dto, user) as any;
    expect(res).toEqual({ success: true });
    // The controller must never surface a code field to the caller.
    expect(res.code).toBeUndefined();
    expect(service.sendOtp).toHaveBeenCalledWith('u1', dto);
  });

  it('validateOtp delegates with the dto', () => {
    service.validateOtp.mockReturnValue({ valid: true });
    const dto: any = {
      parent_id: 'p1',
      student_id: 's1',
      code: '123456',
    };
    expect(controller.validateOtp(dto, user)).toEqual({ valid: true });
    expect(service.validateOtp).toHaveBeenCalledWith('u1', dto);
  });
});
