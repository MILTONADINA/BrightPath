import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { InstitutionStatsService } from './services/institution-stats.service';

const STATS_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
] as const;

/** Per-phase institution dashboard aggregate counters (tenant-scoped). */
@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionStatsController {
  constructor(private readonly service: InstitutionStatsService) {}

  @Get('junior-secondary/stats')
  @Roles(...STATS_ROLES)
  @ApiOperation({ summary: 'Junior-secondary dashboard aggregates' })
  juniorSecondaryStats(@Req() req: AuthenticatedRequest) {
    return this.service.juniorSecondaryStats(req.user.sub);
  }

  @Get('pre-primary/stats')
  @Roles(...STATS_ROLES)
  @ApiOperation({ summary: 'Pre-primary dashboard aggregates' })
  prePrimaryStats(@Req() req: AuthenticatedRequest) {
    return this.service.prePrimaryStats(req.user.sub);
  }

  @Get('primary/stats')
  @Roles(...STATS_ROLES)
  @ApiOperation({ summary: 'Primary dashboard aggregates' })
  primaryStats(@Req() req: AuthenticatedRequest) {
    return this.service.primaryStats(req.user.sub);
  }

  @Get('secondary/stats')
  @Roles(...STATS_ROLES)
  @ApiOperation({ summary: 'Secondary dashboard aggregates' })
  secondaryStats(@Req() req: AuthenticatedRequest) {
    return this.service.secondaryStats(req.user.sub);
  }
}
