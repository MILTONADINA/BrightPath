import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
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
  CreateActivityDto,
  UpdateActivityDto,
  ActivitiesQueryDto,
  EnrollStudentDto,
  UpdateParticipationDto,
  ParticipationQueryDto,
} from './dto/activities.dto';
import { PaginationQueryDto } from '../common/dto/pagination.dto';

@ApiTags('Activities')
@ApiBearerAuth('supabase-jwt')
@Controller('activities')
@UseGuards(SupabaseGuard, RolesGuard)
export class ActivitiesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  // ========== ACTIVITIES ==========

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create an extracurricular activity' })
  @ApiResponse({ status: 201, description: 'Activity created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createActivity(@Body() dto: CreateActivityDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.activitiesService.createActivity({ ...dto, tenant_id: tenantId } as unknown as Prisma.extra_curricular_activitiesUncheckedCreateInput);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT)
  @ApiOperation({ summary: 'List activities with optional filters' })
  @ApiResponse({ status: 200, description: 'Activity list' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findAllActivities(@Req() req: Request, @Query() query: ActivitiesQueryDto, @Query() pagination: PaginationQueryDto) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.findAllActivities(tenantId, query, pagination.page ?? 1, pagination.limit ?? 25);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get activity by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Activity details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Activity not found' })
  findActivity(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.findActivityById(id, tenantId);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update an activity' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Activity updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Activity not found' })
  updateActivity(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateActivityDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.updateActivity(id, tenantId, dto as unknown as Prisma.extra_curricular_activitiesUncheckedUpdateInput);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an activity' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Activity deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — admin only' })
  @ApiResponse({ status: 404, description: 'Activity not found' })
  deleteActivity(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.deleteActivity(id, tenantId);
  }

  // ========== PARTICIPATION ==========

  @Post(':activityId/enroll')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Enroll a student in an activity' })
  @ApiParam({ name: 'activityId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Student enrolled' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  enrollStudent(
    @Param('activityId', ParseUUIDPipe) activityId: string,
    @Body() dto: EnrollStudentDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.enrollStudent({ ...dto, activityId, tenantId });
  }

  @Delete('participation/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Remove a student from an activity' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Student removed from activity' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Participation record not found' })
  unenrollStudent(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.unenrollStudent(id, tenantId);
  }

  @Patch('participation/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update participation details (role, status)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Participation updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Participation record not found' })
  updateParticipation(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateParticipationDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.updateParticipation(id, tenantId, dto as unknown as Prisma.activity_participationUncheckedUpdateInput);
  }

  @Get('participation/list')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List participation records with filters' })
  @ApiResponse({ status: 200, description: 'List of participation records' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findParticipation(@Req() req: Request, @Query() query: ParticipationQueryDto) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.activitiesService.findParticipation(tenantId, query);
  }
}
