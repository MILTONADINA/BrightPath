import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { MaintenanceFacilitiesService } from './maintenance-facilities.service';
import { CreateFacilityDto, UpdateFacilityDto } from './dto/maintenance.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

/** Facilities registry (portal /maintenance/facilities). */
@ApiTags('Maintenance')
@ApiBearerAuth('supabase-jwt')
@Controller('maintenance/facilities')
@UseGuards(SupabaseGuard, RolesGuard)
export class MaintenanceFacilitiesController {
  constructor(private readonly service: MaintenanceFacilitiesService) {}

  @Get()
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.MAINTENANCE_OFFICER,
  )
  @ApiOperation({ summary: 'List facilities' })
  list(@Req() req: AuthenticatedRequest) {
    return this.service.list(req.user.sub);
  }

  @Get(':id')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.MAINTENANCE_OFFICER,
  )
  @ApiOperation({ summary: 'Get a single facility' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.findOne(req.user.sub, id);
  }

  @Post()
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.MAINTENANCE_OFFICER,
  )
  @ApiOperation({ summary: 'Create a facility' })
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateFacilityDto) {
    return this.service.create(req.user.sub, dto);
  }

  @Patch(':id')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.MAINTENANCE_OFFICER,
  )
  @ApiOperation({ summary: 'Update a facility' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFacilityDto,
  ) {
    return this.service.update(req.user.sub, id, dto);
  }
}
