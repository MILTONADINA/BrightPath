import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { TransportBearerAuth } from './transport-tenant-controller.swagger';
import { TransportOfficerStatsService } from './transport-officer-stats.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

/** Transport-officer dashboard aggregate stats. */
@ApiTags('Transport')
@TransportBearerAuth()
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
  officerStats(@Req() req: AuthenticatedRequest) {
    return this.service.officerStats(req.user.sub);
  }
}
