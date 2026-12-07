import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { SignupIntentsService } from './signup-intents.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';

/**
 * AUTH-070: the public signup-intent routes must not be an oracle. send-resume
 * answers byte-identically whether or not the email has a live intent, and a
 * token that names no live intent is a 404 whatever the reason.
 */
const KNOWN = 'known-owner@example.test';
const UNKNOWN = 'nobody-here@example.test';

function row(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: '00000000-0000-4000-8000-000000000070',
    email: KNOWN,
    full_name: 'Known Owner',
    choice: 'standalone',
    token: 'live-resume-token-070',
    status: 'pending',
    expires_at: new Date(Date.now() + 3_600_000),
    created_at: new Date('2026-12-01T00:00:00Z'),
    updated_at: new Date('2026-12-01T00:00:00Z'),
    ...over,
  };
}

describe('AUTH-070 signup-intent anti-enumeration', () => {
  let findFirst: jest.Mock;
  let updateMany: jest.Mock;
  let sendEmail: jest.Mock;
  let service: SignupIntentsService;

  beforeEach(async () => {
    findFirst = jest.fn();
    updateMany = jest.fn().mockResolvedValue({ count: 1 });
    sendEmail = jest.fn().mockResolvedValue({ success: true });
    const mod = await Test.createTestingModule({
      providers: [
        SignupIntentsService,
        {
          provide: PrismaService,
          useValue: { signup_intents: { findFirst, updateMany } },
        },
        {
          provide: ConfigService,
          useValue: { get: () => 'https://portal.example.test' },
        },
        { provide: EmailService, useValue: { sendEmail } },
        {
          provide: RedirectAllowlistService,
          useValue: { assertRedirectAllowed: async (t: string) => t },
        },
      ],
    }).compile();
    service = mod.get(SignupIntentsService);
  });

  it('AUTH-070: send-resume answers a known and an unknown email identically', async () => {
    findFirst.mockResolvedValueOnce(row());
    const known = await service.sendResume(KNOWN);
    findFirst.mockResolvedValueOnce(null);
    const unknown = await service.sendResume(UNKNOWN);

    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(unknown)).toBe(JSON.stringify(known));
    expect(unknown).toEqual({ success: true });
  });

  it.each([
    ['expired', row({ expires_at: new Date(Date.now() - 60_000) })],
    ['consumed', row({ status: 'confirmed' })],
  ])(
    'AUTH-070: send-resume for an %s intent answers like a missing one and sends nothing',
    async (_, stale) => {
      findFirst.mockResolvedValueOnce(stale);
      const res = await service.sendResume(KNOWN);
      findFirst.mockResolvedValueOnce(null);
      const missing = await service.sendResume(UNKNOWN);

      expect(JSON.stringify(res)).toBe(JSON.stringify(missing));
      expect(updateMany).not.toHaveBeenCalled();
      expect(sendEmail).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['random', null],
    ['expired', row({ expires_at: new Date(Date.now() - 60_000) })],
    ['consumed', row({ status: 'confirmed' })],
  ])(
    'AUTH-070: a %s resume token is a 404 with one generic message',
    async (_, stored) => {
      findFirst.mockResolvedValueOnce(stored);
      const err = await service
        .findByToken('random-guess-0f1e2d3c4b5a69788796a5b4c3d2e1f0')
        .then(
          () => null,
          (e: unknown) => e,
        );

      expect(err).toBeInstanceOf(NotFoundException);
      expect(err instanceof NotFoundException && err.getStatus()).toBe(404);
      expect(err instanceof Error && err.message).toBe(
        'Signup intent not found',
      );
    },
  );
});
