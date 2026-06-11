import { NotFoundException } from '@nestjs/common';
import { SignupIntentsService } from './signup-intents.service';

const TOKEN = 'resume-token-abc';

function makeRow(over: Record<string, unknown> = {}) {
  return {
    id: 'i1',
    email: 'jane@example.com',
    full_name: 'Jane Doe',
    choice: 'standalone',
    token: TOKEN,
    status: 'pending',
    expires_at: new Date('2026-02-01T00:00:00Z'),
    created_at: new Date('2026-01-01T00:00:00Z'),
    ...over,
  };
}

describe('SignupIntentsService', () => {
  let prisma: {
    signup_intents: { findUnique: jest.Mock; findFirst: jest.Mock };
  };
  let config: { get: jest.Mock };
  let email: { sendEmail: jest.Mock };
  let service: SignupIntentsService;

  beforeEach(() => {
    prisma = {
      signup_intents: { findUnique: jest.fn(), findFirst: jest.fn() },
    };
    config = { get: jest.fn().mockReturnValue('https://portal.example') };
    email = { sendEmail: jest.fn().mockResolvedValue({ success: true }) };
    service = new SignupIntentsService(
      prisma as never,
      config as never,
      email as never,
    );
  });

  it('findByToken returns the mapped intent', async () => {
    prisma.signup_intents.findUnique.mockResolvedValue(makeRow());
    const res = await service.findByToken(TOKEN);
    expect(res.token).toBe(TOKEN);
    expect(res.expires_at).toBe('2026-02-01T00:00:00.000Z');
  });

  it('findByToken throws NotFound when missing', async () => {
    prisma.signup_intents.findUnique.mockResolvedValue(null);
    await expect(service.findByToken(TOKEN)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('findByEmail lowercases and applies the status filter', async () => {
    prisma.signup_intents.findFirst.mockResolvedValue(makeRow());
    await service.findByEmail('JANE@EXAMPLE.COM', 'pending');
    expect(prisma.signup_intents.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { email: 'jane@example.com', status: 'pending' },
      }),
    );
  });

  it('sendResume emails the resume link for a pending intent', async () => {
    prisma.signup_intents.findFirst.mockResolvedValue(makeRow());
    const res = await service.sendResume('jane@example.com');
    expect(res.success).toBe(true);
    const arg = email.sendEmail.mock.calls[0][0];
    expect(arg.to).toBe('jane@example.com');
    expect(arg.html).toContain(`token=${TOKEN}`);
  });

  it('sendResume silently succeeds (no email) when no pending intent exists', async () => {
    prisma.signup_intents.findFirst.mockResolvedValue(null);
    const res = await service.sendResume('nobody@example.com');
    expect(res.success).toBe(true);
    expect(email.sendEmail).not.toHaveBeenCalled();
  });

  it('findByEmail omits the status filter when none is supplied', async () => {
    prisma.signup_intents.findFirst.mockResolvedValue(makeRow());
    await service.findByEmail('Jane@Example.com');
    expect(prisma.signup_intents.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { email: 'jane@example.com' },
      }),
    );
  });

  it('findByEmail throws NotFound when no intent matches', async () => {
    prisma.signup_intents.findFirst.mockResolvedValue(null);
    await expect(service.findByEmail('ghost@example.com')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('sendResume falls back to the default portal URL when unset', async () => {
    config.get.mockReturnValue(undefined);
    prisma.signup_intents.findFirst.mockResolvedValue(makeRow());

    await service.sendResume('jane@example.com');

    const arg = email.sendEmail.mock.calls[0][0];
    expect(arg.html).toContain('https://bright-path-ten.vercel.app');
  });

  it('toResponse handles string/null timestamps and missing status', async () => {
    prisma.signup_intents.findUnique.mockResolvedValue(
      makeRow({
        status: null,
        expires_at: null,
        created_at: '2026-03-03T03:03:03.000Z',
      }),
    );

    const res = await service.findByToken(TOKEN);

    expect(res.status).toBe('pending'); // null -> default
    expect(res.expires_at).toBeNull(); // null stays null
    // non-Date created_at carries through as the supplied string.
    expect(res.created_at).toBe('2026-03-03T03:03:03.000Z');
  });

  it('toResponse defaults created_at to the epoch when entirely absent', async () => {
    prisma.signup_intents.findUnique.mockResolvedValue(
      makeRow({ created_at: undefined }),
    );

    const res = await service.findByToken(TOKEN);

    expect(res.created_at).toBe(new Date(0).toISOString());
  });
});
