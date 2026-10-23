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
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ApiActivityErrors } from './activities-api-errors.decorator';
import { ActivitiesSportsFacadeService } from './activities-sports-facade.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  AwardHousePointsDto,
  HouseLeaderboardQueryDto,
} from './dto/activities.dto';
import {
  ACTIVITIES_HOUSE_POINTS_WRITE_ROLES,
  ACTIVITIES_HOUSE_READ_ROLES,
} from './activities-house-policy.roles';

/**
 * Activities House Points Controller (split from ActivitiesHousesController)
 */
import {
  requireActorId,
  requireTenantId,
} from '../common/request-identity.helper';

@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@Controller('activities')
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
  @ApiActivityErrors({
    validation: true,
    notFound: 'House or student not found in the caller school scope',
  })
  awardHousePoints(
    @Param('houseId', ParseUUIDPipe) houseId: string,
    @Body() dto: AwardHousePointsDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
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
  @ApiActivityErrors({
    validation: true,
    notFound: 'House or student not found in the caller school scope',
  })
  deductHousePoints(
    @Param('houseId', ParseUUIDPipe) houseId: string,
    @Body() dto: AwardHousePointsDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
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
  @ApiActivityErrors({
    validation: true,
    notFound: 'Academic year not found in the tenant',
  })
  getLeaderboard(
    @Req() req: Request,
    @Query() query: HouseLeaderboardQueryDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.activitiesService.getHousePointsLeaderboard(
      tenantId,
      requireActorId(req.user?.sub),
      query?.academicYearId,
    );
  }

  @Get('houses/:houseId/points-history')
  @Roles(...ACTIVITIES_HOUSE_POINTS_WRITE_ROLES)
  @ApiOperation({ summary: 'Get points history for a house' })
  @ApiParam({ name: 'houseId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Points transaction history' })
  @ApiActivityErrors({ notFound: 'House not found' })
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
