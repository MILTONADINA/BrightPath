import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthCalendarBillingService } from './auth-calendar-billing.service';

/**
 * Auth context — surfaces the caller's tenant id (resolved from the JWT) so the
 * portal can scope client-side state without trusting a body/param value.
 */
@ApiTags('Auth')
@ApiBearerAuth('supabase-jwt')
@Controller('auth')
@UseGuards(SupabaseGuard)
export class AuthContextController {
  constructor(private readonly service: AuthCalendarBillingService) {}

  @Get('context')
  @ApiOperation({ summary: 'Get the authenticated user tenant context' })
  @ApiResponse({ status: 200, description: 'Tenant context returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getContext(
    @CurrentUser() user: { sub: string },
  ): Promise<{ tenantId: string | null }> {
    const tenantId = await this.service.getTenantId(user.sub);
    return { tenantId };
  }
}
