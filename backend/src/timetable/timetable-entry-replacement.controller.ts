import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Put,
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
import { ReplaceTimetableEntriesDto } from './dto/replace-timetable-entries.dto';
import { ReplaceTimetableEntriesResponseDto } from './dto/replace-timetable-entries-response.dto';
import { TimetableEntryReplacementService } from './timetable-entry-replacement.service';
import { TIMETABLE_DESTRUCTIVE_ROLES } from './timetable-policy.roles';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Timetables')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('timetables')
@UseGuards(SupabaseGuard, RolesGuard)
export class TimetableEntryReplacementController {
  constructor(private readonly replacement: TimetableEntryReplacementService) {}

  @Put(':id/entries')
  @Roles(...TIMETABLE_DESTRUCTIVE_ROLES)
  @ApiOperation({
    summary: 'Atomically replace the complete entry set for a timetable',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Replacement committed atomically',
    type: ReplaceTimetableEntriesResponseDto,
  })
  replace(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplaceTimetableEntriesDto,
    @Req() req: Request,
  ) {
    return this.replacement.replace(
      id,
      dto.entries,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }
}
