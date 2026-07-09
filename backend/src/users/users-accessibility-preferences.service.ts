import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateAccessibilityPreferencesDto } from './dto/update-consents.dto';

/**
 * Accessibility preferences backed by public.user_accessibility_preferences
 * (UNIQUE on user_id). Previously the controller returned hardcoded false / just
 * echoed the request body, persisting nothing — so a user's accessibility choices
 * were silently lost across devices/sessions. The portal speaks `large_text`; the
 * column is `font_size` ('large' vs 'medium'), so the two are mapped here. Keyed
 * by the authenticated caller's auth user id (JWT sub) — always self.
 */
@Injectable()
export class UsersAccessibilityPreferencesService {
  constructor(private readonly prisma: PrismaService) {}

  private toResponse(
    row: {
      high_contrast?: boolean | null;
      reduce_motion?: boolean | null;
      screen_reader_optimized?: boolean | null;
      font_size?: string | null;
    } | null,
  ) {
    return {
      high_contrast: row?.high_contrast ?? false,
      reduce_motion: row?.reduce_motion ?? false,
      large_text: row?.font_size === 'large',
      screen_reader_optimized: row?.screen_reader_optimized ?? false,
    };
  }

  async get(userId: string) {
    if (!userId) throw new ForbiddenException('User context required');
    const row = await this.prisma.user_accessibility_preferences.findUnique({
      where: { user_id: userId },
    });
    return this.toResponse(row);
  }

  async update(userId: string, dto: UpdateAccessibilityPreferencesDto) {
    if (!userId) throw new ForbiddenException('User context required');
    const fontSize =
      dto.large_text === undefined
        ? undefined
        : dto.large_text
          ? 'large'
          : 'medium';
    const row = await this.prisma.user_accessibility_preferences.upsert({
      where: { user_id: userId },
      update: {
        ...(dto.high_contrast !== undefined && {
          high_contrast: dto.high_contrast,
        }),
        ...(dto.reduce_motion !== undefined && {
          reduce_motion: dto.reduce_motion,
        }),
        ...(dto.screen_reader_optimized !== undefined && {
          screen_reader_optimized: dto.screen_reader_optimized,
        }),
        ...(fontSize !== undefined && { font_size: fontSize }),
        updated_at: new Date(),
      },
      create: {
        user_id: userId,
        high_contrast: dto.high_contrast ?? false,
        reduce_motion: dto.reduce_motion ?? false,
        screen_reader_optimized: dto.screen_reader_optimized ?? false,
        font_size: dto.large_text ? 'large' : 'medium',
      },
    });
    return this.toResponse(row);
  }
}
