import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { LMS_DISCUSSION_CAPABILITY as CAP } from '../common/capabilities/lms-discussion.capabilities';
import {
  LmsDiscussionCorrectDto,
  LmsDiscussionPublishDto,
  LmsDiscussionThreadQueryDto,
} from './dto/lms-discussion-unlocking.dto';
import {
  LmsDiscussionCapabilityGuard,
  RequiresLmsDiscussionCapability,
} from './lms-discussion-capability.guard';
import { LmsDiscussionThreadPageDto } from './dto/lms-discussion-read.dto';
import { ApiDiscussionTransitionCreated } from './lms-discussion-docs.helper';
import { LmsDiscussionCorrectService } from './lms-discussion-correct.service';
import { LmsDiscussionPublishService } from './lms-discussion-publish.service';
import { LmsDiscussionReadService } from './lms-discussion-read.service';
import { LmsDiscussionReplyService } from './lms-discussion-reply.service';
import { lmsDiscussionActor } from './lms-discussion-unlocking.helper';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';

/** Topic draft/publish, reply, correction and the server-filtered thread read. */
@ApiTags('LMS Discussion')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, LmsCapabilityGuard, LmsDiscussionCapabilityGuard)
@RequireLmsCapability('discussion')
export class LmsDiscussionThreadController {
  constructor(
    private readonly topics: LmsDiscussionPublishService,
    private readonly replies: LmsDiscussionReplyService,
    private readonly reads: LmsDiscussionReadService,
    private readonly corrections: LmsDiscussionCorrectService,
  ) {}

  @Post('topics/:id/publish')
  @HttpCode(HttpStatus.CREATED)
  @RequiresLmsDiscussionCapability(CAP.TOPIC_PUBLISH)
  @ApiOperation({ summary: 'Publish a topic draft to the current audience' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiDiscussionTransitionCreated('Publication transition recorded')
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsDiscussionPublishDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.topics.publish(lmsDiscussionActor(req), id, dto);
  }

  @Post('contributions/:id/correct')
  @HttpCode(HttpStatus.CREATED)
  @RequiresLmsDiscussionCapability(CAP.CORRECT)
  @ApiOperation({
    summary: 'Author correction (new version; lineage retained)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiDiscussionTransitionCreated('Correction transition recorded')
  correct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsDiscussionCorrectDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.corrections.correct(lmsDiscussionActor(req), id, dto);
  }

  @Get('topics/:id/contributions')
  @RequiresLmsDiscussionCapability(CAP.READ)
  @ApiOperation({
    summary: 'Read a thread with the server-applied moderation state',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    type: LmsDiscussionThreadPageDto,
    description: 'One keyset page (at most 100 rows)',
  })
  thread(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: LmsDiscussionThreadQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reads.thread(lmsDiscussionActor(req), id, query);
  }
}
