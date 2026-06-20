import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Reads the caller's phone-verification status.
 *
 * SECURITY (audit MED crypto-secrets / auth-control-bypass): there is NO
 * "mark verified" write here. The ONLY way phone_verified_at gets stamped is
 * via POST /auth/otp/verify (MiscAuthOtpChallengeService.verify), which stamps
 * it + writes the user_phone_verifications audit row AFTER a real OTP
 * challenge.verify() against the server-stored code. A separate unconditional
 * "stamp this client-supplied phone as verified" path was removed because it
 * let any authenticated user mark an arbitrary phone (one they do not control)
 * as verified on their own account, bypassing the phone-verification gate.
 */
@Injectable()
export class MiscAuthOtpService {
  constructor(private readonly prisma: PrismaService) {}

  async isPhoneVerified(userId: string): Promise<{ phone_verified: boolean }> {
    const user = await this.prisma.public_users.findUnique({
      where: { id: userId },
      select: { phone_verified_at: true },
    });
    return { phone_verified: !!user?.phone_verified_at };
  }
}
