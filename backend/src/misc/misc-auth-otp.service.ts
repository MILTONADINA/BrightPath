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
      select: { id: true },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    await this.prisma.public_users.update({
      where: { id: userId },
      data: { phone_verified_at: new Date(), phone, updated_at: new Date() },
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
