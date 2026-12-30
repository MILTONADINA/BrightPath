import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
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
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { LMS_DISCUSSION_CAPABILITY as CAP } from '../common/capabilities/lms-discussion.capabilities';
import {
  LmsDiscussionEndorseDto,
  LmsDiscussionLockDto,
  LmsDiscussionPinDto,
  LmsDiscussionRetentionExecuteDto,
} from './dto/lms-discussion-unlocking.dto';
import {
  LmsDiscussionCapabilityGuard,
  RequiresLmsDiscussionCapability,
} from './lms-discussion-capability.guard';
import { LmsDiscussionRetentionRunViewDto } from './dto/lms-discussion-response.dto';
import { ApiDiscussionTransitionCreated } from './lms-discussion-docs.helper';
import { LmsDiscussionCurationService } from './lms-discussion-curation.service';
import { LmsDiscussionLockService } from './lms-discussion-lock.service';
import { RequiresRemovedForumAuthorRole } from './lms-forum-route-merge.helper';
import { LmsDiscussionRetentionService } from './lms-discussion-retention.service';
import { lmsDiscussionActor } from './lms-discussion-unlocking.helper';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';

/** Pin, lock, reopen and endorse (each its own capability) and retention execution. */
@ApiTags('LMS Discussion')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, LmsCapabilityGuard, LmsDiscussionCapabilityGuard)
@RequireLmsCapability('discussion')
export class LmsDiscussionCurationController {
  constructor(
    private readonly curation: LmsDiscussionCurationService,
    private readonly retention: LmsDiscussionRetentionService,
    private readonly locks: LmsDiscussionLockService,
  ) {}

  @Post('contributions/:id/pin')
  @HttpCode(HttpStatus.CREATED)
  @RequiresLmsDiscussionCapability(CAP.PIN)
  @ApiOperation({ summary: 'Pin one contribution version' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiDiscussionTransitionCreated('Pin transition recorded')
  pin(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsDiscussionPinDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.curation.pin(lmsDiscussionActor(req), id, dto);
  }

  @Post('topics/:id/lock')
  @HttpCode(HttpStatus.CREATED)
  @RequiresRemovedForumAuthorRole()
  @RequiresLmsDiscussionCapability(CAP.LOCK)
  @ApiOperation({ summary: 'Lock one thread' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiDiscussionTransitionCreated('Lock transition recorded')
  lock(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsDiscussionLockDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.locks.lock(lmsDiscussionActor(req), id, dto);
  }

  @Post('topics/:id/reopen')
  @HttpCode(HttpStatus.CREATED)
  @RequiresLmsDiscussionCapability(CAP.REOPEN)
  @ApiOperation({ summary: 'Reopen one locked thread (separate authority)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiDiscussionTransitionCreated('Unlock transition recorded')
  reopen(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsDiscussionLockDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.locks.reopen(lmsDiscussionActor(req), id, dto);
  }

  @Post('answers/:id/endorse')
  @HttpCode(HttpStatus.CREATED)
  @RequiresLmsDiscussionCapability(CAP.ENDORSE)
  @ApiOperation({ summary: 'Endorse one exact answer version' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiDiscussionTransitionCreated('Endorse transition recorded')
  endorse(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsDiscussionEndorseDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.curation.endorse(lmsDiscussionActor(req), id, dto);
  }

  @Post('retention/plans/:id/execute')
  @HttpCode(HttpStatus.OK)
  @RequiresLmsDiscussionCapability(CAP.RETENTION_EXECUTE)
  @ApiOperation({
    summary: 'Execute one approved discussion retention plan (next batch)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: LmsDiscussionRetentionRunViewDto,
    description: 'Per-copy outcome counts for this run',
  })
  execute(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsDiscussionRetentionExecuteDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.retention.execute(lmsDiscussionActor(req), id, dto);
  }
}
