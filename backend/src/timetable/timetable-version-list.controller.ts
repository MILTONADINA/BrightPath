import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { TIMETABLE_CAPABILITY } from '../common/capabilities/timetable.capabilities';
import {
  TimetableVersionExceptionListPageDto,
  TimetableVersionListPageDto,
  TimetableVersionListPageQueryDto,
  TimetableVersionListQueryDto,
} from './dto/timetable-version-list.dto';
import { RequireTimetableCapability } from './timetable-capability.guard';
import { TimetableVersionApi } from './timetable-version-api.decorator';
import { TimetableVersionListService } from './timetable-version-list.service';

/**
 * Authoring list reads for the portal Versions list and Exceptions drawer.
 *
 * OPEN QUESTION (OWNER-GRANT-001, feature 89): these reads are gated by the existing
 * TIMETABLE_CAPABILITY.DRAFT capability because they serve the authoring screens and
 * the spec names no separate list capability. Whether version history and exception
 * review belong to DRAFT, PUBLISH, EXCEPTION or a new read capability is undecided;
 * the grant table stays deny-by-default, so both routes refuse until the owner decides.
 */
@TimetableVersionApi()
@Controller('timetables/versions')
@RequireTimetableCapability(TIMETABLE_CAPABILITY.DRAFT)
export class TimetableVersionListController {
  constructor(private readonly lists: TimetableVersionListService) {}

  @Get()
  @ApiOperation({
    summary:
      'Version headers of the school, newest first (keyset, default 25, max 100); never slot contents',
  })
  @ApiOkResponse({ type: TimetableVersionListPageDto })
  @ApiNotFoundResponse({
    description: 'TIMETABLE.VERSION_NOT_FOUND (unknown or foreign cursor)',
  })
  @ApiServiceUnavailableResponse({
    description: 'Timetable versions schema not yet applied',
  })
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: TimetableVersionListQueryDto,
  ): Promise<TimetableVersionListPageDto> {
    return this.lists.list(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      query,
    );
  }

  @Get(':id/exceptions')
  @ApiOperation({
    summary:
      'Reasoned clash exceptions of one version with status active, expired or stale (keyset, max 100)',
  })
  @ApiOkResponse({ type: TimetableVersionExceptionListPageDto })
  @ApiNotFoundResponse({
    description:
      'TIMETABLE.VERSION_NOT_FOUND (also for foreign or other-school ids)',
  })
  @ApiServiceUnavailableResponse({
    description: 'Timetable versions schema not yet applied',
  })
  exceptions(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TimetableVersionListPageQueryDto,
  ): Promise<TimetableVersionExceptionListPageDto> {
    return this.lists.exceptions(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      id,
      query,
    );
  }
}
