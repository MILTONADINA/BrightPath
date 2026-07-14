import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { OwnerUsageService } from './owner-usage.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

/**
 * Owner-only plan-code / latest-usage reads for the network usage card. Kept in
 * a sibling controller (not OwnerBillingController) so both stay under the
 * controller god-file line limit. All routes are OWNER-scoped and resolve the
 * tenant from the JWT subject — never from the client.
 */
@ApiTags('Owner')
@ApiBearerAuth('supabase-jwt')
@Controller('owner')
@UseGuards(SupabaseGuard, RolesGuard)
export class OwnerUsageController {
  constructor(private readonly usage: OwnerUsageService) {}

  @Get('plan-code')
  @Roles(UserRole.OWNER)
  @ApiOperation({ summary: "The owner tenant's subscription plan code" })
  planCode(@Req() req: AuthenticatedRequest) {
    return this.usage.planCode(req.user.sub);
  }

  @Get('usage/latest')
  @Roles(UserRole.OWNER)
  @ApiOperation({
    summary: 'Latest usage snapshot (students + storage) for the owner tenant',
  })
  latestUsage(@Req() req: AuthenticatedRequest) {
    return this.usage.latestUsage(req.user.sub);
  }
}
