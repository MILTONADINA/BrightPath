import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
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
  LmsUnlockingGraphDto,
  LmsUnlockingOverrideDto,
  LmsUnlockingStateQueryDto,
} from './dto/lms-discussion-unlocking.dto';
import {
  LmsDiscussionCapabilityGuard,
  RequiresLmsDiscussionCapability,
} from './lms-discussion-capability.guard';
import { lmsDiscussionActor } from './lms-discussion-unlocking.helper';
import { LmsUnlockingGraphService } from './lms-unlocking-graph.service';
import { LmsUnlockingOverrideService } from './lms-unlocking-override.service';
import { LmsUnlockingReadService } from './lms-unlocking-read.service';
import { LmsUnlockingStateResponseDto } from './dto/lms-unlocking-read.dto';
import {
  LmsUnlockingGraphVersionViewDto,
  LmsUnlockingOverrideViewDto,
} from './dto/lms-discussion-response.dto';
import { LmsUnlockingEnablementGuard } from './lms-unlocking-enablement.guard';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';

/**
 * Sequential unlocking (FR-014, US-67.6): graph versions, computed state,
 * overrides. Separately enabled: the enablement guard runs before the
 * capability guard and refuses every route until an approved enablement
 * exists (none does today).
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
@RequireLmsCapability('discussion')
export class LmsUnlockingController {
  constructor(
    private readonly graphs: LmsUnlockingGraphService,
    private readonly reads: LmsUnlockingReadService,
    private readonly overrides: LmsUnlockingOverrideService,
  ) {}

  @Put(':id/prerequisites')
  @HttpCode(HttpStatus.OK)
  @RequiresLmsDiscussionCapability(CAP.GRAPH_WRITE)
  @ApiOperation({
    summary:
      'Save a prerequisite graph version (cycle-checked, compare-and-set)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: LmsUnlockingGraphVersionViewDto,
    description: 'Saved graph version',
  })
  saveGraph(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsUnlockingGraphDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.graphs.saveGraph(lmsDiscussionActor(req), id, dto);
  }

  @Get(':id/unlock-state')
  @RequiresLmsDiscussionCapability(CAP.STATE_READ)
  @ApiOperation({ summary: "The caller's computed module access state" })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Module unlock state and the caller unlocking capabilities',
    type: LmsUnlockingStateResponseDto,
  })
  state(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: LmsUnlockingStateQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reads.unlockState(lmsDiscussionActor(req), id, query);
  }

  @Post(':id/overrides')
  @HttpCode(HttpStatus.CREATED)
  @RequiresLmsDiscussionCapability(CAP.OVERRIDE)
  @ApiOperation({
    summary: 'Record a reasoned prerequisite or completion override',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: LmsUnlockingOverrideViewDto,
    description: 'Override recorded; history retained',
  })
  override(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsUnlockingOverrideDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.overrides.override(lmsDiscussionActor(req), id, dto);
  }
}
