import { SignupIntentsService } from './signup-intents.service';

/**
 * Convergence adjudication repro (module auth). A pending signup intent whose
 * full_name carries markup must reach the resume email escaped.
 */

describe('adjudication: resume-signup email escapes full_name (general)', () => {
  it('sends the stored full_name as text, not as markup', async () => {
    const markup = '<img src=x onerror="alert(1)">';
    const prisma = {
      signup_intents: {
        findFirst: jest.fn(async () => ({
          email: 'victim@example.test',
          status: 'pending',
          token: 'tok-1',
          full_name: markup,
          expires_at: null,
          created_at: new Date(),
        })),
      },
    };
    const config = { get: jest.fn(() => undefined) };
    const email = {
      sendEmail: jest.fn(async (_msg: { html: string }) => undefined),
    };
    const svc = new SignupIntentsService(
      prisma as never,
      config as never,
      email as never,
    );

    await svc.sendResume('victim@example.test');

    expect(email.sendEmail).toHaveBeenCalledTimes(1);
    const html = email.sendEmail.mock.calls[0][0].html;
    expect(html).not.toContain(markup);
  });
});
