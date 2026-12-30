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
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { LMS_VIDEO_PROVIDER_OPERATIONS } from '../../common/capabilities/lms-video-provider.capabilities';
import {
  LmsVideoCapabilityGuard,
  RequireLmsVideoCapability,
  type LmsVideoRequest,
} from '../../integrations/lms-video-provider.helper';
import {
  LmsVideoParticipationPageDto,
  LmsVideoParticipationQueryDto,
} from './lms-video-participation.dto';
import { LmsVideoParticipationService } from './lms-video-participation.service';
import { lessonNotFound } from './lms-video-participation.helper';

/**
 * Feature 72 FR-003 / US-72.3 - participation evidence for one lesson.
 * Admission is group A's LmsVideoCapabilityGuard for PARTICIPATION_READ:
 * school-scoped role rows in the JWT tenant, deny-by-default until
 * OWNER-GRANT-001 grants a role. The admitted tenant and school (never a
 * client value) predicate every query.
 */
@ApiTags('LMS Video')
@ApiBearerAuth('supabase-jwt')
@Controller('lms/lessons')
@UseGuards(SupabaseGuard, LmsVideoCapabilityGuard)
export class LmsVideoParticipationController {
  constructor(private readonly participation: LmsVideoParticipationService) {}

  @Get(':id/participation')
  @RequireLmsVideoCapability(LMS_VIDEO_PROVIDER_OPERATIONS.PARTICIPATION_READ)
  @ApiOperation({
    summary: 'List minimized participation evidence for a lesson',
    description:
      'Join/leave facts reconciled from authenticated provider callbacks. Evidence only: never marks attendance.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: LmsVideoParticipationPageDto })
  @ApiBadRequestResponse({ description: 'Invalid query or cursor.' })
  @ApiForbiddenResponse({ description: 'LMS.VIDEO.CAPABILITY_NOT_GRANTED.' })
  @ApiNotFoundResponse({
    description: 'Unknown lesson or a lesson in another tenant or school.',
  })
  list(
    @Param('id', ParseUUIDPipe) lessonId: string,
    @Query() query: LmsVideoParticipationQueryDto,
    @Req() req: LmsVideoRequest,
  ): Promise<LmsVideoParticipationPageDto> {
    const actor = req.lmsVideoActor;
    if (!actor) throw lessonNotFound();
    return this.participation.list(actor, lessonId, query);
  }
}
