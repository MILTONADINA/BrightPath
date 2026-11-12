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
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  LMS_MATERIAL_PUBLICATION_THROTTLE as PUBLICATION_THROTTLE,
  LMS_RATE_LIMITED_DESCRIPTION as RATE_LIMITED,
} from './lms-rate-limits';
import type { PublicationAction } from './lms-content.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { requestActorId, requestTenantId } from '../common/request-identity';
import {
  LMS_MATERIAL_AUTHOR_ROLES,
  LMS_MATERIAL_REVIEW_ROLES,
} from './lms-access-roles';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import {
  LmsMaterialPublicationService,
  type LmsTransitionActor,
} from './lms-material-publication.service';
import {
  LmsMaterialPublicationOutcomeDto,
  LmsMaterialTransitionDto,
} from './dto/lms-material-transition.dto';

const CONFLICT_DESCRIPTION =
  'LMS.MATERIAL.VERSION_CONFLICT (stale base_version or illegal transition) or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST';

function actorOf(req: RoleScopedRequest): LmsTransitionActor {
  return {
    tenantId: requestTenantId(req),
    userId: requestActorId(req),
    roleRows: req.authorizedRoleRows ?? [],
  };
}

/** Versioned publication: review, publish and withdraw (rate limited per principal). */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('lms/materials')
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@RequireLmsCapability('materials')
export class LmsMaterialPublicationController {
  constructor(private readonly publication: LmsMaterialPublicationService) {}

  private run(action: PublicationAction) {
    return (
      id: string,
      dto: LmsMaterialTransitionDto,
      req: RoleScopedRequest,
    ) => this.publication.transition(actorOf(req), id, action, dto);
  }

  @Post(':id/review')
  @HttpCode(HttpStatus.OK)
  @Throttle(PUBLICATION_THROTTLE)
  @ApiResponse({ status: 429, description: RATE_LIMITED })
  @Roles(...LMS_MATERIAL_REVIEW_ROLES)
  @ApiOperation({
    summary:
      'Review a draft (needs the review capability; separate reviewer where the school requires it)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: LmsMaterialPublicationOutcomeDto })
  @ApiResponse({ status: 409, description: CONFLICT_DESCRIPTION })
  review(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsMaterialTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.run('review')(id, dto, req);
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  @Throttle(PUBLICATION_THROTTLE)
  @ApiResponse({ status: 429, description: RATE_LIMITED })
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({
    summary:
      'Publish a reviewed material as an immutable audience version (compare-and-set on base_version)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: LmsMaterialPublicationOutcomeDto })
  @ApiResponse({
    status: 403,
    description: 'LMS.MATERIAL.PUBLICATION_DENIED (stale staff authority)',
  })
  @ApiResponse({ status: 409, description: CONFLICT_DESCRIPTION })
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsMaterialTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.run('publish')(id, dto, req);
  }

  @Post(':id/withdraw')
  @HttpCode(HttpStatus.OK)
  @Throttle(PUBLICATION_THROTTLE)
  @ApiResponse({ status: 429, description: RATE_LIMITED })
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({
    summary:
      'Withdraw a published material: denies new reads; delivered bytes cannot be recalled',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: LmsMaterialPublicationOutcomeDto })
  @ApiResponse({ status: 409, description: CONFLICT_DESCRIPTION })
  withdraw(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsMaterialTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.run('withdraw')(id, dto, req);
  }
}
