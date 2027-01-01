import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ActingSchoolCapabilities } from '../auth/role-grants/acting-school-capability.helper';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { commParticipantOf } from './comm-participant.helper';
import { ReplayedToParticipant } from './comm-participant-replay';
import {
  CommPreferenceListResponseDto,
  CommPreferenceQueryDto,
  CommPreferenceResponseDto,
  CommPreferenceSetDto,
} from './dto/comm-preference.dto';
import { CommPreferenceService } from './comm-preference.service';

/**
 * features/feature-09 FR-012 (BP-COMMS-PREFERENCE-001). A person sets or withdraws one
 * channel and purpose preference. The actor is the session subject and must be the
 * guardian's own linked user; no role grants the right to set another person's.
 * FR-024.e: a write also needs the caller able to message at the acting school
 * (COMM_CAPABILITY_NOT_GRANTED).
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'COMM_PREFERENCE_NOT_OWN or COMM_CAPABILITY_NOT_GRANTED',
})
@Controller('communication/preferences')
@UseGuards(SupabaseGuard)
export class CommPreferenceController {
  constructor(
    private readonly preferences: CommPreferenceService,
    private readonly school: ActingSchoolCapabilities,
  ) {}

  @Post()
  @ReplayedToParticipant()
  @ApiOperation({
    summary:
      'Set a channel and purpose preference, withdraw consent or re-subscribe',
  })
  @ApiOkResponse({ type: CommPreferenceResponseDto })
  set(@Body() dto: CommPreferenceSetDto, @Req() req: AuthenticatedRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return commParticipantOf(this.school, req).then((caller) =>
      this.preferences.set(tenantId, actorId, dto, caller),
    );
  }

  @Get()
  @ApiOperation({ summary: 'Current preference per purpose and channel' })
  @ApiOkResponse({ type: CommPreferenceListResponseDto })
  current(
    @Query() query: CommPreferenceQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.preferences.current(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      query.person_ref,
    );
  }
}
