import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateLocalePreferenceDto } from './dto/update-locale-preference.dto';

/**
 * Locale/display preferences backed by public.user_locale_preferences (UNIQUE
 * on user_id). The portal speaks `locale`; the column is `locale_code`, so the
 * two are mapped here. A user may only read/write their OWN preference — the
 * target :id must equal the authenticated caller (JWT sub).
 */
@Injectable()
export class UsersLocalePreferencesService {
  constructor(private readonly prisma: PrismaService) {}

  private assertSelf(callerId: string, targetId: string) {
    if (!callerId) throw new ForbiddenException('User context required');
    if (callerId !== targetId) {
      throw new ForbiddenException('Cannot access another user preference');
    }
  }

  async get(callerId: string, targetId: string) {
    this.assertSelf(callerId, targetId);
    const row = await this.prisma.user_locale_preferences.findUnique({
      where: { user_id: targetId },
    });
    return {
      locale: row?.locale_code ?? 'en',
      timezone: row?.timezone ?? 'Africa/Nairobi',
      date_format: row?.date_format ?? 'DD/MM/YYYY',
      time_format: row?.time_format ?? '24h',
    };
  }

  async update(
    callerId: string,
    targetId: string,
    dto: UpdateLocalePreferenceDto,
  ) {
    this.assertSelf(callerId, targetId);

    // Confirm the user exists (and gives a clear 404 rather than a FK error).
    const profile = await this.prisma.profiles.findUnique({
      where: { id: targetId },
      select: { id: true },
    });
    if (!profile) throw new NotFoundException('User not found');

    const update: {
      locale_code?: string;
      timezone?: string;
      date_format?: string;
      time_format?: string;
      updated_at: Date;
    } = { updated_at: new Date() };
    if (dto.locale !== undefined) update.locale_code = dto.locale;
    if (dto.timezone !== undefined) update.timezone = dto.timezone;
    if (dto.date_format !== undefined) update.date_format = dto.date_format;
    if (dto.time_format !== undefined) update.time_format = dto.time_format;

    const row = await this.prisma.user_locale_preferences.upsert({
      where: { user_id: targetId },
      update,
      create: {
        user_id: targetId,
        locale_code: dto.locale ?? 'en',
        timezone: dto.timezone ?? 'Africa/Nairobi',
        date_format: dto.date_format ?? 'DD/MM/YYYY',
        time_format: dto.time_format ?? '24h',
      },
    });

    return {
      locale: row.locale_code,
      timezone: row.timezone ?? 'Africa/Nairobi',
      date_format: row.date_format ?? 'DD/MM/YYYY',
      time_format: row.time_format ?? '24h',
    };
  }
}
