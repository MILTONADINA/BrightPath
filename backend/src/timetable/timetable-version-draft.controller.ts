import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { TIMETABLE_CAPABILITY } from '../common/capabilities/timetable.capabilities';
import {
  TimetableVersionCreateDraftDto,
  TimetableVersionDraftViewDto,
  TimetableVersionSaveEntriesDto,
} from './dto/timetable-version.dto';
import { RequireTimetableCapability } from './timetable-capability.guard';
import { TimetableVersionApi } from './timetable-version-api.decorator';
import { TimetableVersionDraftService } from './timetable-version-draft.service';

/**
 * Draft operation (BP-TIMETABLE-DRAFT-001): drafts are separate versions and never
 * touch the published timetable. Holding the draft capability does not publish.
 */
@TimetableVersionApi()
@Controller('timetables/drafts')
@RequireTimetableCapability(TIMETABLE_CAPABILITY.DRAFT)
export class TimetableVersionDraftController {
  constructor(private readonly drafts: TimetableVersionDraftService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a school-local draft (idempotent by intent_id)',
  })
  @ApiOkResponse({ type: TimetableVersionDraftViewDto })
  @ApiResponse({ status: 409, description: 'TIMETABLE.POLICY_NOT_CONFIGURED' })
  create(
    @Req() req: RoleScopedRequest,
    @Body() dto: TimetableVersionCreateDraftDto,
  ) {
    return this.drafts.createDraft(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      dto,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'A draft with its last validation report' })
  @ApiOkResponse({ type: TimetableVersionDraftViewDto })
  get(@Req() req: RoleScopedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.drafts.get(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      id,
    );
  }

  @Put(':id/entries')
  @ApiOperation({
    summary:
      'Replace or append draft slots (max 500 per request, 2,000 per version)',
  })
  @ApiOkResponse({ type: TimetableVersionDraftViewDto })
  @ApiResponse({
    status: 409,
    description: 'TIMETABLE.VERSION_CONFLICT (stale revision)',
  })
  @ApiResponse({ status: 422, description: 'TIMETABLE.SLOT_LIMIT' })
  save(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TimetableVersionSaveEntriesDto,
  ) {
    return this.drafts.saveEntries(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      id,
      dto,
    );
  }

  @Post(':id/validate')
  @ApiOperation({
    summary:
      'Validate the draft deliberately; never changes the published timetable',
  })
  @ApiOkResponse({ type: TimetableVersionDraftViewDto })
  validate(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.drafts.validate(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      id,
    );
  }
}
