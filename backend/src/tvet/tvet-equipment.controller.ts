import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Patch,
  Req,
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
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { TvetEquipmentService } from './tvet-equipment.service';
import { UpdateTvetEquipmentDto } from './dto/update-tvet-equipment.dto';

const WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.TVET_PRINCIPAL,
  UserRole.TVET_DEPUTY,
  UserRole.HOD_TVET,
  UserRole.WORKSHOP_SUPERVISOR,
  UserRole.CHIEF_INSTRUCTOR,
  UserRole.INSTRUCTOR,
  UserRole.TECHNICIAN,
] as const;

/** Status mutation for TVET workshop equipment (companion to the misc reads). */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@Controller('tvet/equipment')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetEquipmentController {
  constructor(private readonly service: TvetEquipmentService) {}

  @Patch(':equipmentId')
  @Roles(...WRITE_ROLES)
  @ApiOperation({ summary: 'Update the operational status of TVET equipment' })
  @ApiParam({ name: 'equipmentId', format: 'uuid' })
  updateStatus(
    @Param('equipmentId', ParseUUIDPipe) equipmentId: string,
    @Body() dto: UpdateTvetEquipmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.updateStatus(req.user.sub, equipmentId, dto);
  }
}
