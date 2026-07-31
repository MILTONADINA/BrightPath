import { randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';

export interface MintedVerificationChallenge {
  challengeId: string;
  code: string;
}

export function emailVerificationIdentifier(email: string): string {
  return `email-verify:${email.toLowerCase()}`;
}

export async function sendVerificationCode(
  emailService: EmailService,
  email: string,
  code: string,
): Promise<void> {
  await emailService.sendEmail({
    to: email,
    subject: 'Your BrightPath verification code',
    html: `<p>Your BrightPath email verification code is:</p>
      <p style="font-size:24px;font-weight:700;letter-spacing:3px">${code}</p>
      <p>It expires in 10 minutes. If you didn't request it, ignore this email.</p>`,
  });
}

/** Create an independent opaque challenge without invalidating another client. */
export async function mintVerificationChallenge(
  prisma: PrismaService,
  identifier: string,
  expiryMs: number,
): Promise<MintedVerificationChallenge> {
  const code = randomInt(100000, 1000000).toString();
  const expiresAt = new Date(Date.now() + expiryMs);
  const created = await prisma.verification_codes.create({
    data: { identifier, code, expires_at: expiresAt },
    select: { id: true },
  });
  return { challengeId: created.id, code };
}
