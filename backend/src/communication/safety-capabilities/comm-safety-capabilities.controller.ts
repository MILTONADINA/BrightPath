import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ActingSchoolCapabilities } from '../../auth/role-grants/acting-school-capability.helper';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import { isImpersonatedRequest } from '../../common/request-identity';
import { secondFactorProven } from '../moderation/comm-moderation-caller.helper';
import { ProjectedResponse } from '../../common/validation/response-projection';
import {
  CommSafetyCapabilitiesQueryDto,
  CommSafetyCapabilitiesResponseDto,
} from './comm-safety-capabilities.dto';
import { CommSafetyCapabilitiesService } from './comm-safety-capabilities.service';

/**
 * features/feature-09 FR-027. The caller's own communication safety
 * capabilities. Tenant and caller come from the verified session only; no role
 * label is read. It informs the screens and authorizes nothing. It carries no
 * release marker, so a release runtime refuses it until the catalogue admits it.
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'The session carries no tenant' })
@ApiNotFoundResponse({ description: 'The named school is not available' })
@ApiBadRequestResponse({ description: 'Validation failed' })
@Controller('communication/capabilities')
@UseGuards(SupabaseGuard)
@Throttle({ long: { ttl: 60000, limit: 60 } })
export class CommSafetyCapabilitiesController {
  constructor(
    private readonly capabilities: CommSafetyCapabilitiesService,
    private readonly school: ActingSchoolCapabilities,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'The communication safety capabilities the caller currently holds',
  })
  @ProjectedResponse(CommSafetyCapabilitiesResponseDto)
  async read(
    @Query() query: CommSafetyCapabilitiesQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommSafetyCapabilitiesResponseDto> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.capabilities.read(tenantId, actorId, query.organization_id, {
      support: isImpersonatedRequest(req),
      secondFactorVerified: secondFactorProven(req, actorId),
      actingSchoolId: await this.school.requestSchoolId(),
    });
  }
}
