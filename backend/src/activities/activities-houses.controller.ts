import {
  Controller,
  Get,
  Post,
  Patch,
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
import { Prisma } from '@prisma/client';
import { ActivitiesService } from './activities.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateHouseDto,
  UpdateHouseDto,
  AssignStudentToHouseDto,
  AwardHousePointsDto,
} from './dto/activities.dto';

@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@Controller('activities')
@UseGuards(SupabaseGuard, RolesGuard)
export class ActivitiesHousesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  // ========== HOUSES ==========

  @Get('houses/list')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'List all houses' })
  @ApiResponse({ status: 200, description: 'List of houses' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findHouses(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.findHouses(tenantId);
  }

  @Post('houses')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a house' })
  @ApiResponse({ status: 201, description: 'House created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createHouse(@Body() dto: CreateHouseDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.activitiesService.createHouse({ ...dto, tenant_id: tenantId } as unknown as Prisma.housesUncheckedCreateInput);
  }

  @Patch('houses/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a house' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'House updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'House not found' })
  updateHouse(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateHouseDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.updateHouse(id, tenantId, dto as unknown as Prisma.housesUncheckedUpdateInput);
  }

  @Post('houses/assign')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Assign a student to a house for an academic year' })
  @ApiResponse({ status: 201, description: 'Student assigned to house' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  assignStudentToHouse(@Body() dto: AssignStudentToHouseDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.assignStudentToHouse({ ...dto, tenantId });
  }

  // ========== HOUSE POINTS ==========

  @Post('houses/:houseId/points')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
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
    const tenantId = req.user?.tenant_id ?? '';
    const awardedBy = req.user?.sub ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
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
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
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
    const tenantId = req.user?.tenant_id ?? '';
    const awardedBy = req.user?.sub ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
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
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'Get house points leaderboard' })
  @ApiResponse({ status: 200, description: 'House points leaderboard' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getLeaderboard(@Req() req: Request, @Query('academicYearId') academicYearId?: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getHousePointsLeaderboard(tenantId, academicYearId);
  }

  @Get('houses/:houseId/points-history')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get points history for a house' })
  @ApiParam({ name: 'houseId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Points transaction history' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'House not found' })
  getPointsHistory(@Param('houseId', ParseUUIDPipe) houseId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.getHousePointsHistory(houseId, tenantId);
  }
}
