import { Test, TestingModule } from '@nestjs/testing';
import { MiscAuthOtpController } from './misc-auth-otp.controller';
import { MiscAuthOtpService } from './misc-auth-otp.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('MiscAuthOtpController', () => {
  let controller: MiscAuthOtpController;
  const service = {
    markPhoneVerified: jest.fn(),
    isPhoneVerified: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MiscAuthOtpController],
      providers: [{ provide: MiscAuthOtpService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MiscAuthOtpController);
  });

  afterEach(() => jest.clearAllMocks());

  it('markPhoneVerified delegates the user id and phone', () => {
    service.markPhoneVerified.mockReturnValue({ success: true });
    const dto: any = { userId: 'u1', phone: '+254700' };
    expect(controller.markPhoneVerified(dto)).toEqual({ success: true });
    expect(service.markPhoneVerified).toHaveBeenCalledWith('u1', '+254700');
  });

  it('isPhoneVerified delegates the user id', () => {
    service.isPhoneVerified.mockReturnValue({ verified: true });
    expect(controller.isPhoneVerified('u1')).toEqual({ verified: true });
    expect(service.isPhoneVerified).toHaveBeenCalledWith('u1');
  });
});
