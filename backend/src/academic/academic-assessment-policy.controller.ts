import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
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
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AssessmentPolicyVersionsService } from './assessment-policy-versions.service';
import {
  ACADEMIC_DEFINE_ROLES,
  ACADEMIC_POLICY_ROLES,
  requireAcademicIdempotencyKey,
} from './academic-structure.helper';
import {
  AssessmentPolicyListQueryDto,
  AssessmentPolicyVersionDto,
  PublishAssessmentPolicyDto,
  SupersedeAssessmentPolicyDto,
} from './dto/academic-structure.dto';

type AcademicRequest = {
  user: { sub?: string; tenant_id?: string };
  organizationScope?: ActorOrganizationScope;
};

const READ_ROLES = [...ACADEMIC_POLICY_ROLES, ...ACADEMIC_DEFINE_ROLES];

/**
 * BP-ASSESSMENT-POLICY-001 routes (US-02.1, FR-001), relative to /api/v1. Publishing and
 * superseding are the policy capability only; reads are open to staff of the school.
 */
@ApiTags('Academic Structure')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'No capability for this school' })
@ApiNotFoundResponse({
  description: 'Unknown, foreign or out-of-scope record (identical body)',
})
@Controller('academic')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicAssessmentPolicyController {
  constructor(private readonly policies: AssessmentPolicyVersionsService) {}

  @Post('assessment-policies')
  @Roles(...ACADEMIC_POLICY_ROLES)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary:
      'Publish the first grading policy version of a school (BP-ASSESSMENT-POLICY-001)',
  })
  @ApiUnprocessableEntityResponse({
    description:
      'WEIGHTS_OVERLAP, WEIGHTS_INCOMPLETE, ROUNDING_POLICY_UNKNOWN, DATE_INVALID',
  })
  @ApiCreatedResponse({ type: AssessmentPolicyVersionDto })
  @ApiConflictResponse({
    description: 'STALE_BASE_VERSION: a current version exists; supersede it',
  })
  publish(
    @Request() req: AcademicRequest,
    @Body() dto: PublishAssessmentPolicyDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<AssessmentPolicyVersionDto> {
    requireAcademicIdempotencyKey(key);
    return this.policies.publish(
      requireActorId(req.user.sub),
      dto,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Post('assessment-policies/:id/supersede')
  @Roles(...ACADEMIC_POLICY_ROLES)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary:
      'Supersede the current policy version; prior grades keep their version',
  })
  @ApiCreatedResponse({ type: AssessmentPolicyVersionDto })
  @ApiConflictResponse({ description: 'STALE_BASE_VERSION (nothing written)' })
  supersede(
    @Request() req: AcademicRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SupersedeAssessmentPolicyDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<AssessmentPolicyVersionDto> {
    requireAcademicIdempotencyKey(key);
    return this.policies.supersede(
      requireActorId(req.user.sub),
      id,
      dto,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Get('assessment-policies')
  @Roles(...READ_ROLES)
  @ApiOperation({
    summary: 'List policy versions of a school (keyset, limit <= 100)',
  })
  @ApiOkResponse({ description: 'Keyset page of AssessmentPolicyVersionDto' })
  @ApiBadRequestResponse({ description: 'Invalid cursor or limit' })
  listPolicies(
    @Request() req: AcademicRequest,
    @Query() query: AssessmentPolicyListQueryDto,
  ) {
    return this.policies.list(
      query,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Get('assessment-policies/:id')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Read one policy version with its effective range' })
  @ApiOkResponse({ type: AssessmentPolicyVersionDto })
  getPolicy(
    @Request() req: AcademicRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.policies.findOne(
      id,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }
}
