import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
  BadRequestException,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ActivitiesSportsFacadeService } from './activities-sports-facade.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateHouseDto,
  UpdateHouseDto,
  AssignStudentToHouseDto,
  ListHousesQueryDto,
} from './dto/activities.dto';
import { ACTIVITIES_HOUSE_WRITE_ROLES } from './activities-house-policy.roles';

@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@Controller('activities')
@UseGuards(SupabaseGuard, RolesGuard)
export class ActivitiesHousesController {
  constructor(
    private readonly activitiesService: ActivitiesSportsFacadeService,
  ) {}

  // ========== HOUSES ==========

  @Get('houses/list')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'List all houses' })
  @ApiResponse({ status: 200, description: 'List of houses' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findHouses(@Req() req: Request, @Query() query: ListHousesQueryDto = {}) {
    const tenantId = req.user?.tenant_id ?? '';
    return query.organization_id
      ? this.activitiesService.findHouses(
          tenantId,
          query.organization_id,
          req.user?.sub ?? '',
        )
      : this.activitiesService.findHouses(
          tenantId,
          undefined,
          req.user?.sub ?? '',
        );
  }

  @Post('houses')
  @Roles(...ACTIVITIES_HOUSE_WRITE_ROLES)
  @ApiOperation({ summary: 'Create a house' })
  @ApiResponse({ status: 201, description: 'House created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createHouse(@Body() dto: CreateHouseDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.activitiesService.createHouse({
      ...dto,
      tenant_id: tenantId,
      actor_user_id: req.user?.sub ?? '',
    });
  }

  @Patch('houses/:id')
  @Roles(...ACTIVITIES_HOUSE_WRITE_ROLES)
  @ApiOperation({ summary: 'Update a house' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'House updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'House not found' })
  updateHouse(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateHouseDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.updateHouse(
      id,
      tenantId,
      dto,
      req.user?.sub ?? '',
    );
  }

  @Post('houses/assign')
  @Roles(...ACTIVITIES_HOUSE_WRITE_ROLES)
  @ApiOperation({ summary: 'Assign a student to a house for an academic year' })
  @ApiResponse({ status: 201, description: 'Student assigned to house' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  assignStudentToHouse(
    @Body() dto: AssignStudentToHouseDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.assignStudentToHouse({
      ...dto,
      tenantId,
      actorUserId: req.user?.sub ?? '',
    });
  }
}
