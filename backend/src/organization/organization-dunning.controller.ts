import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { OrganizationDunningService } from './organization-dunning.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { DunningSettingsDto } from './dto/dunning-settings.dto';
import { OrganizationTenantRootGuard } from './organization-tenant-root.guard';

/**
 * Caller-tenant dunning (automatic payment-reminder) settings. tenant_id is
 * always derived from the JWT, never the body. Kept in its own controller to
 * stay within the 150-line controller god-file limit.
 */
@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard, OrganizationTenantRootGuard)
export class OrganizationDunningController {
  constructor(private readonly dunning: OrganizationDunningService) {}

  @Get('dunning-settings')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: "Get the caller tenant's dunning settings" })
  @ApiResponse({ status: 200, type: DunningSettingsDto })
  getSettings(@CurrentUser() user: AuthUser): Promise<DunningSettingsDto> {
    return this.dunning.getSettings(this.requireTenant(user));
  }

  @Put('dunning-settings')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: "Update the caller tenant's dunning settings" })
  @ApiResponse({ status: 200, type: DunningSettingsDto })
  @ApiResponse({ status: 400, description: 'Invalid reminder ordering' })
  updateSettings(
    @CurrentUser() user: AuthUser,
    @Body() dto: DunningSettingsDto,
  ): Promise<DunningSettingsDto> {
    return this.dunning.upsertSettings(this.requireTenant(user), dto);
  }

  private requireTenant(user: AuthUser): string {
    if (!user.tenant_id) {
      throw new BadRequestException('Tenant ID required');
    }
    return user.tenant_id;
  }
}
