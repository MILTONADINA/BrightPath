import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ActivitiesSportsFacadeService } from './activities-sports-facade.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AwardHousePointsDto } from './dto/activities.dto';
import {
  ACTIVITIES_HOUSE_POINTS_WRITE_ROLES,
  ACTIVITIES_HOUSE_READ_ROLES,
} from './activities-house-policy.roles';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * Activities House Points Controller (split from ActivitiesHousesController)
 */
import { EffectCardinality } from './activities-operations';
@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('activities')
@EffectCardinality('ZERO_OR_ONE')
@UseGuards(SupabaseGuard, RolesGuard)
export class ActivitiesHousePointsController {
  constructor(
    private readonly activitiesService: ActivitiesSportsFacadeService,
  ) {}

  @Post('houses/:houseId/points')
  @Roles(...ACTIVITIES_HOUSE_POINTS_WRITE_ROLES)
  @ApiOperation({ summary: 'Award points to a house' })
  @ApiParam({ name: 'houseId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Points awarded' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  awardHousePoints(
    @Param('houseId', ParseUUIDPipe) houseId: string,
    @Body() dto: AwardHousePointsDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const awardedBy = requireActorId(req.user?.sub);
    return this.activitiesService.awardHousePoints({
      house_id: houseId,
      student_id: dto.studentId,
      points: dto.points,
      reason: dto.reason,
      category: dto.category,
      awarded_by: awardedBy,
      tenant_id: tenantId,
    });
  }

  @Post('houses/:houseId/deduct')
  @Roles(...ACTIVITIES_HOUSE_POINTS_WRITE_ROLES)
  @ApiOperation({ summary: 'Deduct points from a house' })
  @ApiParam({ name: 'houseId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Points deducted' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  deductHousePoints(
    @Param('houseId', ParseUUIDPipe) houseId: string,
    @Body() dto: AwardHousePointsDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const awardedBy = requireActorId(req.user?.sub);
    return this.activitiesService.deductHousePoints({
      house_id: houseId,
      student_id: dto.studentId,
      points: dto.points,
      reason: dto.reason,
      category: dto.category,
      awarded_by: awardedBy,
      tenant_id: tenantId,
    });
  }

  @Get('houses/leaderboard')
  @Roles(...ACTIVITIES_HOUSE_READ_ROLES)
  @ApiOperation({ summary: 'Get house points leaderboard' })
  @ApiResponse({ status: 200, description: 'House points leaderboard' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getLeaderboard(
    @Req() req: Request,
    @Query('academicYearId') academicYearId?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.getHousePointsLeaderboard(
      tenantId,
      requireActorId(req.user?.sub),
      academicYearId,
    );
  }

  @Get('houses/:houseId/points-history')
  @Roles(...ACTIVITIES_HOUSE_POINTS_WRITE_ROLES)
  @ApiOperation({ summary: 'Get points history for a house' })
  @ApiParam({ name: 'houseId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Points transaction history' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'House not found' })
  getPointsHistory(
    @Param('houseId', ParseUUIDPipe) houseId: string,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.getHousePointsHistory(
      houseId,
      tenantId,
      requireActorId(req.user?.sub),
    );
  }
}
