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
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiCreatedResponse,
} from '@nestjs/swagger';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AcademicCatalogueOperation } from './academic-catalogue-operation.decorator';
import { AcademicCatalogueOperationGuard } from './academic-catalogue-operation.guard';
import {
  PublishAssessmentPolicyApi,
  SupersedeAssessmentPolicyApi,
} from './academic-assessment-throttle.decorator';
import { AssessmentPolicyVersionsService } from './assessment-policy-versions.service';
import {
  ACADEMIC_DEFINE_ROLES,
  ACADEMIC_POLICY_ROLES,
  type AcademicRequest,
  requireAcademicIdempotencyKey,
} from './academic-structure.helper';
import {
  AssessmentPolicyListQueryDto,
  AssessmentPolicyVersionDto,
  PublishAssessmentPolicyDto,
  SupersedeAssessmentPolicyDto,
} from './dto/academic-structure.dto';

const READ_ROLES = [...ACADEMIC_POLICY_ROLES, ...ACADEMIC_DEFINE_ROLES];

/**
 * BP-ASSESSMENT-POLICY-001 routes (US-02.1, FR-001), relative to /api/v1. Publishing and
 * superseding are the policy capability only and share one per-actor rate-limit bucket
 * (academic-assessment-throttle.decorator.ts); reads are open to staff of the school.
 */
@ApiTags('Academic Structure')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'No capability for this school' })
@ApiNotFoundResponse({
  description: 'Unknown, foreign or out-of-scope record (identical body)',
})
@Controller('academic')
@ApiServiceUnavailableResponse({
  description: 'RELEASE_AUTHORITY_UNAVAILABLE: not admitted by the release profile',
})
@UseGuards(AcademicCatalogueOperationGuard, SupabaseGuard, RolesGuard)
export class AcademicAssessmentPolicyController {
  constructor(private readonly policies: AssessmentPolicyVersionsService) {}

  @Post('assessment-policies')
  @AcademicCatalogueOperation('academic.assessment_policy.publish')
  @Roles(...ACADEMIC_POLICY_ROLES)
  @PublishAssessmentPolicyApi()
  @ApiCreatedResponse({ type: AssessmentPolicyVersionDto })
  publish(
    @Request() req: AcademicRequest,
    @Body() dto: PublishAssessmentPolicyDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<AssessmentPolicyVersionDto> {
    return this.policies.publish(
      requireActorId(req.user.sub),
      dto,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
      requireAcademicIdempotencyKey(key),
    );
  }

  @Post('assessment-policies/:id/supersede')
  @AcademicCatalogueOperation('academic.assessment_policy.supersede')
  @Roles(...ACADEMIC_POLICY_ROLES)
  @SupersedeAssessmentPolicyApi()
  @ApiCreatedResponse({ type: AssessmentPolicyVersionDto })
  supersede(
    @Request() req: AcademicRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SupersedeAssessmentPolicyDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<AssessmentPolicyVersionDto> {
    return this.policies.supersede(
      requireActorId(req.user.sub),
      id,
      dto,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
      requireAcademicIdempotencyKey(key),
    );
  }

  @Get('assessment-policies')
  @AcademicCatalogueOperation('academic.assessment_policy.list')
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
  @AcademicCatalogueOperation('academic.assessment_policy.get')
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
