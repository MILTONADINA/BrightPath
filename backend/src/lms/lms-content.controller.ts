import {
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { requestRoleScope, requestTenantId } from '../common/request-identity';
import {
  LMS_CONTENT_POLICY_SIGN_ROLES,
  LMS_MATERIAL_AUTHOR_ROLES,
} from './lms-access-roles';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import { LmsContentPolicyService } from './lms-content-policy.service';
import {
  lmsContentPolicyActor,
  requireLmsContentIdempotencyKey,
} from './lms-content-request.helper';
import {
  LmsContentPolicyQueryDto,
  LmsContentPolicySignDto,
  LmsContentPolicyViewDto,
  LmsContentSourceRulesResponseDto,
} from './dto/lms-content.dto';

const DISABLED_OR_FOREIGN =
  'RELEASE.OPERATION.DISABLED (materials not enabled) or a school outside your scope (identical body)';

/**
 * FR-006 / US-66.3 / LB-07: the school-signed content policy (closed category
 * list, description limits, approved locales). BrightPath supplies no default:
 * until a school signs a version, reads answer LMS.CONTENT_POLICY.NOT_CONFIGURED
 * and material create is refused. Every route answers 404
 * RELEASE.OPERATION.DISABLED until the release profile enables `materials`.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({ description: DISABLED_OR_FOREIGN })
@Controller('lms/content')
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@RequireLmsCapability('materials')
export class LmsContentController {
  constructor(private readonly policies: LmsContentPolicyService) {}

  @Get('policy')
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({
    summary:
      "The school's latest signed content policy (no default; never invented)",
  })
  @ApiOkResponse({ type: LmsContentPolicyViewDto })
  @ApiConflictResponse({
    description:
      'LMS.CONTENT_POLICY.NOT_CONFIGURED: the school has signed none',
  })
  currentPolicy(
    @Req() req: RoleScopedRequest,
    @Query() query: LmsContentPolicyQueryDto,
  ): Promise<LmsContentPolicyViewDto> {
    return this.policies.current(
      requestTenantId(req),
      requestRoleScope(req),
      query.organization_id,
    );
  }

  @Post('policy')
  @Throttle({ long: { limit: 10, ttl: 60000 } })
  @Roles(...LMS_CONTENT_POLICY_SIGN_ROLES)
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Stable identity for this signing attempt',
  })
  @ApiOperation({
    summary:
      'Sign the next content-policy version (compare-and-set on base_version; idempotent by intent_id)',
  })
  @ApiCreatedResponse({ type: LmsContentPolicyViewDto })
  @ApiBadRequestResponse({
    description:
      'LMS.CONTENT_POLICY.INVALID or a missing/malformed Idempotency-Key',
  })
  @ApiConflictResponse({
    description:
      'LMS.CONTENT_POLICY.VERSION_CONFLICT (stale base_version) or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  async signPolicy(
    @Req() req: RoleScopedRequest,
    @Body() dto: LmsContentPolicySignDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<LmsContentPolicyViewDto> {
    requireLmsContentIdempotencyKey(key);
    return this.policies.sign(lmsContentPolicyActor(req), dto);
  }

  @Get('source-rules')
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({
    summary:
      'Which source kind (object or external link) each material type may carry (FR-008)',
  })
  @ApiOkResponse({ type: LmsContentSourceRulesResponseDto })
  sourceRules(): LmsContentSourceRulesResponseDto {
    return this.policies.sourceRules();
  }
}
