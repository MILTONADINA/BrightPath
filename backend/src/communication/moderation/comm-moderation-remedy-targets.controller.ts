import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ModerationActingSchoolInterceptor } from './comm-moderation-acting-school.interceptor';
import { moderationCaller } from './comm-moderation-caller.helper';
import { CommModerationRemedyTargetsResponseDto } from './comm-moderation-remedy-targets.dto';
import { CommModerationRemedyTargetsService } from './comm-moderation-remedy-targets.service';

/**
 * features/feature-09 FR-024.c. The targets one restoration may name, so the
 * moderator picks them and types no reference. Same admission as the restoration.
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'Capability not granted, step-up required, or the actor is conflicted',
})
@ApiNotFoundResponse({ description: 'Decision not found in this tenant' })
@ApiConflictResponse({ description: 'The case has no successful appeal' })
@Controller('communication/moderation/decisions/:decisionId')
@UseGuards(SupabaseGuard)
@UseInterceptors(ModerationActingSchoolInterceptor)
@Throttle({ long: { ttl: 60000, limit: 60 } })
export class CommModerationRemedyTargetsController {
  constructor(private readonly targets: CommModerationRemedyTargetsService) {}

  @Get('remedy-targets')
  @ApiOperation({
    summary: 'List the targets a restoration of this case may name',
  })
  @ProjectedResponse(CommModerationRemedyTargetsResponseDto)
  list(
    @Param('decisionId', ParseUUIDPipe) decisionId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommModerationRemedyTargetsResponseDto> {
    const { tenantId, actorId, proof } = moderationCaller(req);
    return this.targets.list(tenantId, actorId, decisionId, ...proof);
  }
}
