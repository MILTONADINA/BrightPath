import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  grantedSchoolScope,
  InstitutionLevelRead,
} from './institution-level-grant';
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
  @InstitutionLevelRead('junior_secondary')
  @ApiOperation({ summary: 'Junior-secondary dashboard aggregates' })
  juniorSecondaryStats(@Req() req: RoleScopedRequest) {
    return this.service.juniorSecondaryStats(
      req.user.sub,
      ...grantedSchoolScope(req),
    );
  }

  @Get('pre-primary/stats')
  @Roles(...STATS_ROLES)
  @InstitutionLevelRead('pre_primary')
  @ApiOperation({ summary: 'Pre-primary dashboard aggregates' })
  prePrimaryStats(@Req() req: RoleScopedRequest) {
    return this.service.prePrimaryStats(
      req.user.sub,
      ...grantedSchoolScope(req),
    );
  }

  @Get('primary/stats')
  @Roles(...STATS_ROLES)
  @InstitutionLevelRead('primary')
  @ApiOperation({ summary: 'Primary dashboard aggregates' })
  primaryStats(@Req() req: RoleScopedRequest) {
    return this.service.primaryStats(req.user.sub, ...grantedSchoolScope(req));
  }

  @Get('secondary/stats')
  @Roles(...STATS_ROLES)
  @InstitutionLevelRead('secondary')
  @ApiOperation({ summary: 'Secondary dashboard aggregates' })
  secondaryStats(@Req() req: RoleScopedRequest) {
    return this.service.secondaryStats(
      req.user.sub,
      ...grantedSchoolScope(req),
    );
  }
}
