import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import {
  AuthCalendarBillingService,
  CalendarSettingsResult,
} from './auth-calendar-billing.service';

/**
 * Calendar settings — weekend days, work-week start and academic-year start
 * month for the tenant, derived from the tenant's country and stored overrides.
 */
@ApiTags('Calendar')
@ApiBearerAuth('supabase-jwt')
@Controller('calendar')
@UseGuards(SupabaseGuard, RolesGuard)
export class CalendarSettingsController {
  constructor(private readonly service: AuthCalendarBillingService) {}

  @Get('settings')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get calendar settings for the current tenant' })
  @ApiResponse({ status: 200, description: 'Calendar settings returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getSettings(
    @CurrentUser() user: { sub: string },
  ): Promise<CalendarSettingsResult | null> {
    const tenantId = await this.service.getTenantId(user.sub);
    return this.service.getCalendarSettings(tenantId);
  }
}
