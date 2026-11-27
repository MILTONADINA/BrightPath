import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LMS_VIDEO_PROVIDER_OPERATIONS as OPS } from '../common/capabilities/lms-video-provider.capabilities';
import {
  LmsVideoProviderErrorDto,
  LmsVideoProviderProfileQueryDto,
  LmsVideoProviderProfileResponseDto,
} from './dto/lms-video-provider.dto';
import {
  LmsVideoCapabilityGuard,
  RequireLmsVideoCapability,
  type LmsVideoRequest,
} from './lms-video-provider.helper';
import { LmsVideoProviderProfileService } from './lms-video-provider-profile.service';

/**
 * Feature 72 FR-001 / US-72.1: the read-only video-provider approval view.
 *
 * Every operation (schedule, join, record) is listed with its missing
 * evidence. There is deliberately NO enable endpoint: enablement is a signed
 * release-profile act (ADR-007), never an API call.
 */
@ApiTags('Integrations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'LMS.VIDEO.CAPABILITY_NOT_GRANTED (deny-by-default; no existence leak)',
  type: LmsVideoProviderErrorDto,
})
@Controller('integrations/video')
@UseGuards(SupabaseGuard, LmsVideoCapabilityGuard)
export class LmsVideoProviderController {
  constructor(private readonly profiles: LmsVideoProviderProfileService) {}

  @Get('profile')
  @RequireLmsVideoCapability(OPS.PROFILE_READ)
  @ApiOperation({
    summary:
      'Video operation approval status: each operation with present and missing evidence (read-only)',
  })
  @ApiOkResponse({
    description:
      'One entry per operation; disabled unless the signed release profile lists it',
    type: LmsVideoProviderProfileResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'VALIDATION.FIELD_INVALID or VALIDATION.FIELD_REQUIRED (organization_id)',
    type: LmsVideoProviderErrorDto,
  })
  async profile(
    @Req() req: LmsVideoRequest,
    @Query() _query: LmsVideoProviderProfileQueryDto,
  ): Promise<LmsVideoProviderProfileResponseDto> {
    // The guard resolved and admitted the server-derived scope.
    const actor = req.lmsVideoActor;
    if (!actor) {
      throw new DomainException(
        ErrorCode.LMS_VIDEO_CAPABILITY_NOT_GRANTED,
        'This operation is not available to you.',
      );
    }
    return this.profiles.readProfile(actor);
  }
}
