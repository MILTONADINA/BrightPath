import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { DurableMutation } from '../common/durable-process/durable-mutation.decorator';
import { ReleaseActivationService } from './release-activation.service';
import {
  DurableProcessActivationTransitionDto,
  DurableProcessActivationTransitionResponseDto,
  DurableProcessReleaseProfileDto,
} from './dto/release-activation.dto';
import { ReleaseProfileIdPipe } from './release-profile-id.pipe';

/**
 * Control-plane release activation (BP-RELEASE-ACTIVATION-001). The route role
 * is a presentation pre-filter only; authority is the deny-by-default
 * release-authority capability plus the signed-authority verifier (LB-10).
 * Tenant principals never reach a transition.
 */
@ApiTags('Platform Release Activation')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Missing release-authority capability' })
@Controller('platform/release/profiles')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class ReleaseActivationController {
  constructor(private readonly service: ReleaseActivationService) {}

  @Post(':profileId/transitions')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Transition one manifest version of a release profile',
  })
  @ApiParam({ name: 'profileId', example: 'FIRST_SCHOOL_PORTAL_V1' })
  @DurableMutation('release.activation.transition')
  @ApiOkResponse({ type: DurableProcessActivationTransitionResponseDto })
  @ApiConflictResponse({
    description:
      'Forbidden edge, concurrent writer, rollback or intent conflict',
  })
  @ApiUnprocessableEntityResponse({
    description: 'Not RELEASE-READY or revalidation missing',
  })
  transition(
    @Param('profileId', ReleaseProfileIdPipe) profileId: string,
    @Body() dto: DurableProcessActivationTransitionDto,
    @Request() req: RoleScopedRequest,
  ): Promise<DurableProcessActivationTransitionResponseDto> {
    return this.service.transition(profileId, dto, {
      id: requireActorId(req.user?.sub ?? req.user?.userId),
      roles: req.userRoles ?? [],
    });
  }

  @Get(':profileId')
  @ApiOperation({ summary: 'Read activation state and executable operations' })
  @ApiParam({ name: 'profileId', example: 'FIRST_SCHOOL_PORTAL_V1' })
  @ApiOkResponse({ type: DurableProcessReleaseProfileDto })
  getProfile(
    @Param('profileId', ReleaseProfileIdPipe) profileId: string,
    @Request() req: RoleScopedRequest,
  ): Promise<DurableProcessReleaseProfileDto> {
    return this.service.getProfile(profileId, {
      id: requireActorId(req.user?.sub ?? req.user?.userId),
      roles: req.userRoles ?? [],
    });
  }
}
