import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * INV-CONC-023: the consume write carries the unused and unexpired predicates,
 * so a challenge that expired after the caller's read is not marked verified.
 * A missed predicate (expired, or already consumed) is refused, not thrown.
 */
export async function consumeOnboardingOtpChallenge(
  prisma: Pick<PrismaService, 'verification_codes'>,
  verificationId: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    await prisma.verification_codes.update({
      where: {
        id: verificationId,
        verified: false,
        expires_at: { gt: new Date() },
      },
      data: { verified: true },
    });
    return { success: true };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2025'
    ) {
      return { success: false, error: 'Code expired' };
    }
    throw error;
  }
}
