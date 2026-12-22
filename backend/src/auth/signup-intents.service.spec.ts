import { NotFoundException } from '@nestjs/common';
import { SignupIntentsService } from './signup-intents.service';
import { SignupResumeLinkResolver } from '../communication/email/system-email/resolvers/signup-resume-link.resolver';
import { signupResumeGeneration } from '../communication/email/system-email/resolvers/signup-resume-generation.helper';

const TOKEN = 'resume-token-abc';

function makeRow(over: Record<string, unknown> = {}) {
  return {
    id: 'i1',
    email: 'jane@example.com',
    full_name: 'Jane Doe',
    choice: 'standalone',
    token: TOKEN,
    status: 'pending',
    expires_at: new Date('2099-02-01T00:00:00Z'),
    created_at: new Date('2026-01-01T00:00:00Z'),
    updated_at: new Date('2026-01-01T00:00:00Z'),
    ...over,
  };
}

describe('SignupIntentsService', () => {
  let prisma: {
    signup_intents: { findFirst: jest.Mock; updateMany: jest.Mock };
  };
  let config: { get: jest.Mock };
  let email: { sendEmail: jest.Mock };
  let service: SignupIntentsService;

  beforeEach(() => {
    prisma = {
      signup_intents: {
        findFirst: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    config = { get: jest.fn().mockReturnValue('https://portal.example') };
    email = { sendEmail: jest.fn().mockResolvedValue({ success: true }) };
    service = new SignupIntentsService(
      prisma as never,
      config as never,
      email as never,
      // Feature 79 FR-008: the allowlist admits the resume target here.
      { assertRedirectAllowed: jest.fn(async (t: string) => t) } as never,
    );
  });

  it('findByToken returns the mapped intent', async () => {
    prisma.signup_intents.findFirst.mockResolvedValue(makeRow());
    const res = await service.findByToken(TOKEN);
    expect(res.token).toBe(TOKEN);
    expect(res.expires_at).toBe('2099-02-01T00:00:00.000Z');
    expect(prisma.signup_intents.findFirst).toHaveBeenCalledWith({
      where: {
        token: TOKEN,
        status: 'pending',
        OR: [{ expires_at: null }, { expires_at: { gt: expect.any(Date) } }],
      },
    });
  });

  it('findByToken throws NotFound when missing', async () => {
    prisma.signup_intents.findFirst.mockResolvedValue(null);
    await expect(service.findByToken(TOKEN)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it.each([
    ['expired', makeRow({ expires_at: new Date(Date.now() - 60_000) })],
    ['consumed', makeRow({ status: 'confirmed' })],
  ])(
    'findByToken rejects an %s credential returned by the datastore',
    async (_, row) => {
      prisma.signup_intents.findFirst.mockResolvedValue(row);

      await expect(service.findByToken(TOKEN)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    },
  );

  it('exposes no findByEmail (intent payload must not be fetchable by email)', () => {
    // Removed with the public lookup-by-email route (PR #161 review, P1):
    // the response includes the resume token, so an email-keyed read would
    // hand out resume credentials. sendResume is the only email-keyed action.
    expect(
      (service as unknown as Record<string, unknown>)['findByEmail'],
    ).toBeUndefined();
  });

  it('sendResume emails the resume link for a pending intent', async () => {
    prisma.signup_intents.findFirst.mockResolvedValue(makeRow());
    const res = await service.sendResume('jane@example.com');
    expect(res.success).toBe(true);
    const arg = email.sendEmail.mock.calls[0][0];
    expect(arg.to).toBe('jane@example.com');
    expect(arg.html).toContain(`token=${TOKEN}`);
    // Must link to the served portal route (/resume-signup), not /signup/resume
    // which hits the SPA 404 catch-all and dead-ends signup recovery.
    expect(arg.html).toContain(`/resume-signup?token=${TOKEN}`);
    expect(arg.html).not.toContain('/signup/resume');
    // email param prefills the ResumeSignup form (it reads ?email=, not ?token=)
    expect(arg.html).toContain('email=jane%40example.com');
    expect(prisma.signup_intents.findFirst).toHaveBeenCalledWith({
      where: {
        email: 'jane@example.com',
        status: 'pending',
        OR: [{ expires_at: null }, { expires_at: { gt: expect.any(Date) } }],
      },
      orderBy: { created_at: 'desc' },
    });
  });

  it('sendResume silently succeeds (no email) when no pending intent exists', async () => {
    prisma.signup_intents.findFirst.mockResolvedValue(null);
    const res = await service.sendResume('nobody@example.com');
    expect(res.success).toBe(true);
    expect(email.sendEmail).not.toHaveBeenCalled();
  });

  it.each([
    ['expired', makeRow({ expires_at: new Date(Date.now() - 60_000) })],
    ['consumed', makeRow({ status: 'confirmed' })],
  ])(
    'sendResume anti-enumerates an %s intent without emailing it',
    async (_, row) => {
      prisma.signup_intents.findFirst.mockResolvedValue(row);

      await expect(service.sendResume('jane@example.com')).resolves.toEqual({
        success: true,
      });
      expect(email.sendEmail).not.toHaveBeenCalled();
    },
  );

  it('sendResume uses the explicitly configured portal URL', async () => {
    config.get.mockReturnValue('https://portal.example.test');
    prisma.signup_intents.findFirst.mockResolvedValue(makeRow());

    await service.sendResume('jane@example.com');

    const arg = email.sendEmail.mock.calls[0][0];
    expect(arg.html).toContain('https://portal.example.test');
  });

  it('sendResume hands the link to the system boundary with the persisted intent id', async () => {
    prisma.signup_intents.findFirst.mockResolvedValue(makeRow());

    await service.sendResume('jane@example.com');

    expect(email.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'jane@example.com' }),
      { kind: 'system', purpose: 'SIGNUP_RESUME_LINK', issuanceId: 'i1' },
    );
  });

  it('sendResume renders exactly the envelope the server resolver reserves', async () => {
    prisma.signup_intents.findFirst.mockResolvedValue(makeRow());
    const resolver = new SignupResumeLinkResolver(
      {
        signup_intents: {
          findFirst: async () => ({
            id: 'i1',
            email: 'jane@example.com',
            full_name: 'Jane Doe',
            token: TOKEN,
            status: 'pending',
            expires_at: new Date('2099-02-01T00:00:00Z'),
            updated_at: new Date('2026-01-01T00:00:00Z'),
          }),
        },
      },
      { assertRedirectAllowed: async (target: string) => target },
      () => 'https://portal.example',
    );

    await service.sendResume('jane@example.com');
    const reserved = await resolver.resolve({
      kind: 'system',
      purpose: 'SIGNUP_RESUME_LINK',
      issuanceId: 'i1',
    });
    const [compatibility] = email.sendEmail.mock.calls[0];

    expect(compatibility).toEqual({
      to: reserved?.recipient,
      subject: reserved?.subject,
      html: reserved?.html,
      text: reserved?.text,
    });
  });

  it('stamps the pending intent before the send so the resolver reads a real generation', async () => {
    prisma.signup_intents.findFirst.mockResolvedValue(makeRow());

    await service.sendResume('jane@example.com');

    const args = prisma.signup_intents.updateMany.mock.calls[0][0];
    expect(args.where).toEqual({ id: 'i1', status: 'pending' });
    expect(args.data.updated_at).toBeInstanceOf(Date);
    expect(
      prisma.signup_intents.updateMany.mock.invocationCallOrder[0],
    ).toBeLessThan(email.sendEmail.mock.invocationCallOrder[0]);
  });

  it('advances the generation for each explicit resend instead of reusing one', async () => {
    let stored = makeRow();
    prisma.signup_intents.findFirst.mockImplementation(async () => ({
      ...stored,
    }));
    prisma.signup_intents.updateMany.mockImplementation(
      async (args: { data: { updated_at: Date } }) => {
        stored = { ...stored, updated_at: args.data.updated_at };
        return { count: 1 };
      },
    );

    await service.sendResume('jane@example.com');
    await service.sendResume('jane@example.com');

    const [first, second] = prisma.signup_intents.updateMany.mock.calls.map(
      (call) => call[0].data.updated_at,
    );
    expect(signupResumeGeneration(second)).toBe(
      signupResumeGeneration(first) + 1,
    );
  });

  it('sends nothing when the intent stopped being pending before the stamp landed', async () => {
    prisma.signup_intents.findFirst.mockResolvedValue(makeRow());
    prisma.signup_intents.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.sendResume('jane@example.com')).resolves.toEqual({
      success: true,
    });
    expect(email.sendEmail).not.toHaveBeenCalled();
  });

  it('keeps the opaque response when the boundary denies the send', async () => {
    prisma.signup_intents.findFirst.mockResolvedValue(makeRow());
    email.sendEmail.mockResolvedValue({
      success: false,
      error: 'EMAIL_EFFECT_DENIED',
    });

    await expect(service.sendResume('jane@example.com')).resolves.toEqual({
      success: true,
    });
  });

  it('toResponse handles string/null timestamps and missing status', async () => {
    prisma.signup_intents.findFirst.mockResolvedValue(
      makeRow({
        expires_at: null,
        created_at: '2026-03-03T03:03:03.000Z',
      }),
    );

    const res = await service.findByToken(TOKEN);

    expect(res.status).toBe('pending');
    expect(res.expires_at).toBeNull(); // null stays null
    // non-Date created_at carries through as the supplied string.
    expect(res.created_at).toBe('2026-03-03T03:03:03.000Z');
  });

  it('toResponse defaults created_at to the epoch when entirely absent', async () => {
    prisma.signup_intents.findFirst.mockResolvedValue(
      makeRow({ created_at: undefined }),
    );

    const res = await service.findByToken(TOKEN);

    expect(res.created_at).toBe(new Date(0).toISOString());
  });
});
