import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { LMS_DISCUSSION_CAPABILITY as CAP } from '../common/capabilities/lms-discussion.capabilities';
import {
  LmsUnlockingOverrideHistoryQueryDto,
  LmsUnlockingOverrideHistoryResponseDto,
  LmsUnlockingPrerequisitesQueryDto,
  LmsUnlockingPrerequisitesResponseDto,
} from './dto/lms-unlocking-read.dto';
import {
  LmsDiscussionCapabilityGuard,
  RequiresLmsDiscussionCapability,
} from './lms-discussion-capability.guard';
import { lmsDiscussionActor } from './lms-discussion-unlocking.helper';
import { LmsUnlockingEnablementGuard } from './lms-unlocking-enablement.guard';
import { LmsUnlockingReadService } from './lms-unlocking-read.service';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';

/**
 * Sequential-unlocking reads for the graph editor and the override history
 * (FR-014, US-67.6; OQ-67-PU-2, OQ-67-PU-3). Same guard order as the write
 * controller: the enablement guard refuses every route until an approved
 * enablement exists (none does today), then the exact capability is checked.
 */
@ApiTags('LMS Unlocking')
@ApiBearerAuth('supabase-jwt')
@Controller('lms/courses')
@UseGuards(
  SupabaseGuard,
  LmsCapabilityGuard,
  LmsUnlockingEnablementGuard,
  LmsDiscussionCapabilityGuard,
)
@ApiResponse({
  status: 403,
  description: 'Sequential unlocking is not enabled, or capability missing',
})
@ApiResponse({
  status: 404,
  description: 'The school is outside the caller capability scope',
})
@RequireLmsCapability('discussion')
export class LmsUnlockingReadController {
  constructor(private readonly reads: LmsUnlockingReadService) {}

  @Get(':id/prerequisites')
  @RequiresLmsDiscussionCapability(CAP.GRAPH_WRITE)
  @ApiOperation({
    summary: 'The current prerequisite graph version and its edges',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Current graph version (0 with no edges when none is saved)',
    type: LmsUnlockingPrerequisitesResponseDto,
  })
  prerequisites(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: LmsUnlockingPrerequisitesQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reads.prerequisites(lmsDiscussionActor(req), id, query);
  }

  @Get(':id/overrides')
  @RequiresLmsDiscussionCapability(CAP.OVERRIDE)
  @ApiOperation({
    summary: 'Retained override history, newest first (keyset-paginated)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'One page of override records (default 25, max 100)',
    type: LmsUnlockingOverrideHistoryResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid query or an incomplete keyset cursor',
  })
  overrides(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: LmsUnlockingOverrideHistoryQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reads.overrideHistory(lmsDiscussionActor(req), id, query);
  }
}
