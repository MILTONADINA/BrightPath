import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiOkResponse } from '@nestjs/swagger';
import { TransportOfficerStatsResponseDto } from './dto/transport-officer-stats-response.dto';
import { TransportForbiddenResponse } from './transport-conflict-response.swagger';
import { TransportTenantScopedApi } from './transport-tenant-controller.swagger';
import { TransportOfficerStatsService } from './transport-officer-stats.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { transportActorOf } from './transport-request-actor';

/** Transport-officer dashboard aggregate stats. */
@TransportTenantScopedApi()
@Controller('transport')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportOfficerStatsController {
  constructor(private readonly service: TransportOfficerStatsService) {}

  @Get('officer-stats')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TRANSPORT_OFFICER,
  )
  @ApiOperation({ summary: 'Transport-officer dashboard headline counters' })
  @ApiOkResponse({ type: TransportOfficerStatsResponseDto })
  @TransportForbiddenResponse('tenant_required')
  officerStats(@Req() req: AuthenticatedRequest) {
    return this.service.officerStats(transportActorOf(req));
  }
}
