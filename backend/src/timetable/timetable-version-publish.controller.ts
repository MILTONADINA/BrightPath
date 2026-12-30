import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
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
  TimetableVersionPageQueryDto,
  TimetableVersionPublishDto,
  TimetableVersionPublishedViewDto,
} from './dto/timetable-version.dto';
import { RequireTimetableCapability } from './timetable-capability.guard';
import {
  TimetableMutationThrottle,
  TimetableVersionApi,
} from './timetable-version-api.decorator';
import { TimetableVersionPublishService } from './timetable-version-publish.service';
import { TimetableDeliveryPageDto } from './dto/timetable-version-read-response.dto';

/**
 * Publish operation (BP-TIMETABLE-PUBLISH-001): the only way a version becomes
 * current or a published version is superseded. Separate from drafting and withdrawal.
 */
@TimetableVersionApi()
@Controller('timetables')
@RequireTimetableCapability(TIMETABLE_CAPABILITY.PUBLISH)
export class TimetableVersionPublishController {
  constructor(private readonly publication: TimetableVersionPublishService) {}

  @Post('drafts/:id/publish')
  @TimetableMutationThrottle()
  @ApiOperation({
    summary:
      'Publish one validated draft: re-validate, reserve resources, supersede, atomically',
  })
  @ApiOkResponse({ type: TimetableVersionPublishedViewDto })
  @ApiResponse({
    status: 409,
    description:
      'TIMETABLE.RESOURCE_CONFLICT, TIMETABLE.POLICY_STALE or TIMETABLE.VERSION_CONFLICT',
  })
  @ApiResponse({
    status: 422,
    description: 'TIMETABLE.VALIDATION_FAILED with the error list',
  })
  publish(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TimetableVersionPublishDto,
  ) {
    return this.publication.publish(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      id,
      dto,
    );
  }

  @Get('versions/:id/deliveries')
  @ApiOperation({
    summary:
      'Per-recipient delivery states of a published version (max 100 per page)',
  })
  @ApiOkResponse({
    type: TimetableDeliveryPageDto,
    description: 'Cursor page of delivery states',
  })
  deliveries(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TimetableVersionPageQueryDto,
  ) {
    return this.publication.deliveries(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      id,
      query,
    );
  }
}
