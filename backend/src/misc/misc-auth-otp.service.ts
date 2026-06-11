import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Phone-verification stamps on public_users.phone_verified_at. Used by the
 * portal OTP flow after a successful phone OTP challenge.
 */
@Injectable()
export class MiscAuthOtpService {
  constructor(private readonly prisma: PrismaService) {}

  async markPhoneVerified(userId: string, phone: string) {
    const user = await this.prisma.public_users.findUnique({
      where: { id: userId },
      select: { id: true, tenant_id: true },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    const now = new Date();
    // F-040: stamp + audit row must be atomic — otherwise the phone can be
    // marked verified with no corresponding verification-history row.
    await this.prisma.$transaction(async (tx) => {
      await tx.public_users.update({
        where: { id: userId },
        data: { phone_verified_at: now, phone, updated_at: now },
      });
      // Persist an audit-trail row for every successful phone OTP challenge so
      // verification history is queryable (the public_users stamp only keeps
      // the latest verification). tenant_id is required by the table's RLS.
      if (user.tenant_id) {
        await tx.user_phone_verifications.create({
          data: {
            tenant_id: user.tenant_id,
            user_id: userId,
            phone,
            verified_at: now,
          },
        });
      }
    });
    return { success: true };
  }

  async isPhoneVerified(userId: string): Promise<{ phone_verified: boolean }> {
    const user = await this.prisma.public_users.findUnique({
      where: { id: userId },
      select: { phone_verified_at: true },
    });
    return { phone_verified: !!user?.phone_verified_at };
  }
}
