import { SignupIntentsService } from './signup-intents.service';

/**
 * INV-SEC-060: the resume-signup email carries the stored full_name as text,
 * never as markup.
 */
describe('SignupIntentsService.sendResume escapes full_name (INV-SEC-060)', () => {
  function build(fullName: string) {
    const prisma = {
      signup_intents: {
        findFirst: jest.fn(async () => ({
          id: 'intent-1',
          email: 'victim@example.test',
          status: 'pending',
          token: 'tok-1',
          full_name: fullName,
          expires_at: null,
          created_at: new Date(),
          updated_at: new Date(),
        })),
        updateMany: jest.fn(async () => ({ count: 1 })),
      },
    };
    const config = { get: jest.fn(() => 'https://portal.example.test') };
    const email = {
      sendEmail: jest.fn(async (_msg: { html: string }) => undefined),
    };
    const svc = new SignupIntentsService(
      prisma as never,
      config as never,
      email as never,
      // Feature 79 FR-008: the allowlist admits the resume target here.
      { assertRedirectAllowed: jest.fn(async (t: string) => t) } as never,
    );
    return { svc, email };
  }

  it('sends the stored full_name as text, not as markup', async () => {
    const markup = '<img src=x onerror="alert(1)">';
    const { svc, email } = build(markup);

    await svc.sendResume('victim@example.test');

    expect(email.sendEmail).toHaveBeenCalledTimes(1);
    const html = email.sendEmail.mock.calls[0][0].html;
    expect(html).not.toContain(markup);
    expect(html).toContain('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  });

  it('leaves an ordinary name readable', async () => {
    const { svc, email } = build("Ama O'Neil");

    await svc.sendResume('victim@example.test');

    const html = email.sendEmail.mock.calls[0][0].html;
    expect(html).toContain('Hello Ama O&#39;Neil,');
  });
});
