import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  TIMETABLE_ACTIVE_READ_ROLES,
  TIMETABLE_WRITE_ROLES,
} from './timetable-policy.roles';
import { TimetableService } from './timetable.service';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Timetables')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('timetables')
@UseGuards(SupabaseGuard, RolesGuard)
export class TimetableLifecycleController {
  constructor(private readonly service: TimetableService) {}

  @Get('active')
  @Roles(...TIMETABLE_ACTIVE_READ_ROLES)
  @ApiOperation({ summary: 'Get the currently active timetable' })
  findActive(@Req() req: Request) {
    return this.service.findActive(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      TIMETABLE_ACTIVE_READ_ROLES,
    );
  }

  @Get('stats')
  @Roles(...TIMETABLE_WRITE_ROLES)
  @ApiOperation({ summary: 'Get timetable statistics' })
  getStats(@Req() req: Request) {
    return this.service.getStats(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Post(':id/activate')
  @Roles(...TIMETABLE_WRITE_ROLES)
  @ApiOperation({ summary: 'Set the active timetable for its school' })
  @ApiParam({ name: 'id', format: 'uuid' })
  setActive(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.service.setActive(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }
}
