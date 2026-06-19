import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { MiscTvetEquipmentService } from './misc-tvet-equipment.service';
import {
  CreateTvetEquipmentDto,
  LogEquipmentMaintenanceDto,
  TvetEquipmentQueryDto,
} from './dto/misc-misc.dto';

const TVET_ROLES = [
  UserRole.ADMIN,
  UserRole.TVET_PRINCIPAL,
  UserRole.TVET_DEPUTY,
  UserRole.HOD_TVET,
  UserRole.WORKSHOP_SUPERVISOR,
  UserRole.CHIEF_INSTRUCTOR,
  UserRole.INSTRUCTOR,
  UserRole.TECHNICIAN,
] as const;

@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@Controller('tvet/equipment')
@UseGuards(SupabaseGuard, RolesGuard)
export class MiscTvetEquipmentController {
  constructor(private readonly service: MiscTvetEquipmentService) {}

  @Get()
  @Roles(...TVET_ROLES)
  @ApiOperation({ summary: 'List TVET workshop equipment' })
  list(
    @Query() query: TvetEquipmentQueryDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.list(user.sub, query.workshopId);
  }

  @Post()
  @Roles(...TVET_ROLES)
  @ApiOperation({ summary: 'Register a piece of TVET workshop equipment' })
  create(
    @Body() dto: CreateTvetEquipmentDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.create(user.sub, dto);
  }

  @Post(':equipmentId/maintenance')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...TVET_ROLES)
  @ApiOperation({ summary: 'Log a maintenance event for TVET equipment' })
  @ApiParam({ name: 'equipmentId', format: 'uuid' })
  logMaintenance(
    @Param('equipmentId', ParseUUIDPipe) equipmentId: string,
    @Body() dto: LogEquipmentMaintenanceDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.logMaintenance(user.sub, equipmentId, dto.notes);
  }
}
