import { SignupIntentsController } from './signup-intents.controller';

describe('SignupIntentsController', () => {
  let service: {
    sendResume: jest.Mock;
    findByToken: jest.Mock;
  };
  let controller: SignupIntentsController;

  beforeEach(() => {
    service = {
      sendResume: jest.fn().mockResolvedValue({ success: true }),
      findByToken: jest.fn().mockResolvedValue({ id: 'i1' }),
    };
    controller = new SignupIntentsController(service as never);
  });

  it('sendResume forwards the email', async () => {
    await controller.sendResume({ email: 'jane@example.com' });
    expect(service.sendResume).toHaveBeenCalledWith('jane@example.com');
  });

  it('findByToken forwards the token', async () => {
    await controller.findByToken('tok');
    expect(service.findByToken).toHaveBeenCalledWith('tok');
  });

  it('exposes no lookup-by-email route (resume tokens must not be fetchable by email)', () => {
    expect(
      (controller as unknown as Record<string, unknown>)['findByEmail'],
    ).toBeUndefined();
  });
});
