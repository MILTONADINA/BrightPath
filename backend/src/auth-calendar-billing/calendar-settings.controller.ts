import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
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
import { CalendarSettingsWriteService } from './calendar-settings.service';
import { UpdateCalendarSettingsDto } from './dto/auth-calendar-billing.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';

/**
 * Calendar settings — weekend days, work-week start and academic-year start
 * month for the tenant, derived from the tenant's country and stored overrides.
 */
@ApiTags('Calendar')
@ApiBearerAuth('supabase-jwt')
@Controller('calendar')
@UseGuards(SupabaseGuard, RolesGuard)
export class CalendarSettingsController {
  constructor(
    private readonly service: AuthCalendarBillingService,
    private readonly writeService: CalendarSettingsWriteService,
  ) {}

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

  @Patch('settings')
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Update calendar settings (weekend days, work-week start, AY start)',
  })
  @ApiResponse({
    status: 200,
    description: 'Updated calendar settings returned',
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async updateSettings(
    @Req() req: RoleScopedRequest,
    @Body() dto: UpdateCalendarSettingsDto,
  ): Promise<CalendarSettingsResult | null> {
    if (!req.organizationScope?.tenantWide) {
      throw new ForbiddenException(
        'A tenant-wide role grant is required to update calendar settings',
      );
    }
    const tenantId = await this.writeService.getTenantId(req.user.sub);
    return this.writeService.saveCalendarSettings(tenantId, dto);
  }
}
