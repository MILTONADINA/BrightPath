import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async create(data: Prisma.public_usersCreateInput) {
    return this.prisma.public_users.create({
      data,
    });
  }

  async findAll() {
    return this.prisma.public_users.findMany();
  }

  async findOne(id: string) {
    return this.prisma.public_users.findUnique({
      where: { id },
    });
  }

  async findByEmail(email: string) {
    return this.prisma.public_users.findUnique({
      where: { email },
    });
  }

  async update(id: string, data: Prisma.public_usersUpdateInput) {
    return this.prisma.public_users.update({
      where: { id },
      data,
    });
  }

  async remove(id: string) {
    return this.prisma.public_users.delete({
      where: { id },
    });
  }

  // ==================== Profile Methods ====================

  /**
   * Get user profile by user ID
   * The profile ID matches the auth user ID
   */
  async getProfile(userId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: {
        id: true,
        tenant_id: true,
        school_id: true,
        full_name: true,
        email: true,
        phone: true,
        gender: true,
        avatar_url: true,
        status: true,
        onboarding_complete: true,
        consents: true,
        created_at: true,
        updated_at: true,
      },
    });

    if (!profile) {
      throw new NotFoundException('Profile not found');
    }

    return profile;
  }

  /**
   * Update user profile
   */
  async updateProfile(userId: string, data: UpdateProfileDto) {
    // Verify profile exists
    const existing = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });

    if (!existing) {
      throw new NotFoundException('Profile not found');
    }

    return this.prisma.profiles.update({
      where: { id: userId },
      data: {
        ...(data.full_name !== undefined && { full_name: data.full_name }),
        ...(data.phone !== undefined && { phone: data.phone }),
        ...(data.avatar_url !== undefined && { avatar_url: data.avatar_url }),
        ...(data.gender !== undefined && { gender: data.gender }),
        updated_at: new Date(),
      },
      select: {
        id: true,
        tenant_id: true,
        school_id: true,
        full_name: true,
        email: true,
        phone: true,
        gender: true,
        avatar_url: true,
        status: true,
        onboarding_complete: true,
        consents: true,
        created_at: true,
        updated_at: true,
      },
    });
  }

  /**
   * Update profile consents (for consent step)
   */
  async updateProfileConsents(userId: string, consents: Prisma.InputJsonValue) {
    const existing = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });

    if (!existing) {
      throw new NotFoundException('Profile not found');
    }

    return this.prisma.profiles.update({
      where: { id: userId },
      data: {
        consents,
        updated_at: new Date(),
      },
    });
  }

  /**
   * Mark user onboarding as complete
   */
  async markOnboardingComplete(userId: string) {
    return this.prisma.profiles.update({
      where: { id: userId },
      data: {
        onboarding_complete: true,
        updated_at: new Date(),
      },
    });
  }
}
