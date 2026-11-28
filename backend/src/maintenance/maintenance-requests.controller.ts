import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiResponse,
} from '@nestjs/swagger';
import { MaintenanceRequestsService } from './maintenance-requests.service';
import {
  CreateMaintenanceRequestDto,
  ListRequestsQueryDto,
  UpdateMaintenanceRequestDto,
} from './dto/maintenance.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CompleteWorkOrderDto } from './dto/maintenance-completion.dto';
import { MaintenanceCompletionRowDto } from './dto/maintenance-completion-response.dto';

/** Maintenance work-orders + dashboard stats (portal /maintenance). */
@ApiTags('Maintenance')
@ApiBearerAuth('supabase-jwt')
@Controller('maintenance')
@UseGuards(SupabaseGuard, RolesGuard)
export class MaintenanceRequestsController {
  constructor(private readonly service: MaintenanceRequestsService) {}

  @Get('stats')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.MAINTENANCE_OFFICER,
  )
  @ApiOperation({ summary: 'Maintenance dashboard headline counters' })
  stats(@Req() req: AuthenticatedRequest) {
    return this.service.stats(req.user.sub);
  }

  @Get('requests')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.MAINTENANCE_OFFICER,
  )
  @ApiOperation({ summary: 'List maintenance requests (most recent first)' })
  list(@Req() req: AuthenticatedRequest, @Query() query: ListRequestsQueryDto) {
    return this.service.list(req.user.sub, query);
  }

  @Get('requests/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.MAINTENANCE_OFFICER,
  )
  @ApiOperation({ summary: 'Get a single maintenance request' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.findOne(req.user.sub, id);
  }

  @Post('requests')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.MAINTENANCE_OFFICER,
    UserRole.CLEANER,
  )
  @ApiOperation({ summary: 'Create a maintenance request' })
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateMaintenanceRequestDto,
  ) {
    return this.service.create(req.user.sub, dto);
  }

  @Patch('requests/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.MAINTENANCE_OFFICER,
  )
  @ApiOperation({ summary: 'Update a maintenance request (status/fields)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMaintenanceRequestDto,
  ) {
    return this.service.update(req.user.sub, id, dto);
  }

  @Post('work-orders/:id/completion')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.MAINTENANCE_OFFICER,
  )
  @ApiOperation({
    summary:
      'Complete a work order with an independent inspection (FR-006); refused without acceptance',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: MaintenanceCompletionRowDto,
    description: 'Inspected completion recorded or replayed',
  })
  @ApiResponse({
    status: 422,
    description: 'MAINTENANCE.ACCEPTANCE.MISSING (stays in progress)',
  })
  @ApiResponse({
    status: 403,
    description: 'MAINTENANCE.ACCEPTANCE.SEPARATION_OF_DUTIES',
  })
  @ApiResponse({
    status: 409,
    description: 'MAINTENANCE.WORK_ORDER.STALE or intent reuse',
  })
  complete(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompleteWorkOrderDto,
  ) {
    return this.service.complete(req.user.sub, id, dto);
  }
}
