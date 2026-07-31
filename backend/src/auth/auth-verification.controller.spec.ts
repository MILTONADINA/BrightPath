import { AuthVerificationController } from './auth-verification.controller';

describe('AuthVerificationController', () => {
  let service: {
    generate: jest.Mock;
    resend: jest.Mock;
    verify: jest.Mock;
  };
  let controller: AuthVerificationController;

  beforeEach(() => {
    service = {
      generate: jest.fn().mockResolvedValue({ success: true, code: '123456' }),
      resend: jest.fn().mockResolvedValue({ success: true, code: '654321' }),
      verify: jest.fn().mockResolvedValue({ success: true }),
    };
    controller = new AuthVerificationController(service as never);
  });

  it('generate forwards only the email (never the client userId)', async () => {
    await controller.generate({ userId: 'client-1', email: 'a@b.com' });
    expect(service.generate).toHaveBeenCalledWith('a@b.com');
  });

  it('resend forwards the email and opaque challenge id', async () => {
    await controller.resend({
      userId: 'client-1',
      email: 'a@b.com',
      challengeId: '11111111-1111-4111-8111-111111111111',
    } as never);
    expect(service.resend).toHaveBeenCalledWith(
      'a@b.com',
      '11111111-1111-4111-8111-111111111111',
    );
  });

  it('verify forwards the email, code and opaque challenge id', async () => {
    await controller.verify({
      userId: 'client-1',
      email: 'a@b.com',
      code: '123456',
      challengeId: '11111111-1111-4111-8111-111111111111',
    } as never);
    expect(service.verify).toHaveBeenCalledWith(
      'a@b.com',
      '123456',
      '11111111-1111-4111-8111-111111111111',
    );
  });
});
