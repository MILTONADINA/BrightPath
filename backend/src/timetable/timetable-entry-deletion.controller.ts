import {
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { TimetableEntriesService } from './timetable-entries.service';
import { TIMETABLE_DESTRUCTIVE_ROLES } from './timetable-policy.roles';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Timetables')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('timetables')
@UseGuards(SupabaseGuard, RolesGuard)
export class TimetableEntryDeletionController {
  constructor(private readonly entries: TimetableEntriesService) {}

  @Delete('entries/:id')
  @Roles(...TIMETABLE_DESTRUCTIVE_ROLES)
  @ApiOperation({ summary: 'Delete a timetable entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  removeEntry(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.entries.deleteEntry(
      id,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }

  @Delete('class/:classId/clear')
  @Roles(...TIMETABLE_DESTRUCTIVE_ROLES)
  @ApiOperation({ summary: 'Clear all timetable entries for a class section' })
  @ApiParam({ name: 'classId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Class timetable cleared' })
  clearClassTimetable(
    @Param('classId', ParseUUIDPipe) classId: string,
    @Req() req: Request,
  ) {
    return this.entries.clearByClass(
      classId,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }
}
