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
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AcademicCatalogueOperation } from './academic-catalogue-operation.decorator';
import { AssessmentPolicyRouteRefusals } from './academic-assessment-policy-api.decorator';
import { AcademicCatalogueOperationGuard } from './academic-catalogue-operation.guard';
import {
  PublishAssessmentPolicyApi,
  SupersedeAssessmentPolicyApi,
} from './academic-assessment-throttle.decorator';
import { AssessmentPolicyVersionsService } from './assessment-policy-versions.service';
import { POLICY_READ_CAPABILITIES } from './assessment-read-actor.helper';
import {
  type AcademicRequest,
  requireAcademicIdempotencyKey,
} from './academic-structure.helper';
import {
  AssessmentPolicyListQueryDto,
  AssessmentPolicyVersionDto,
  PublishAssessmentPolicyDto,
  SupersedeAssessmentPolicyDto,
} from './dto/academic-structure.dto';
import { ApiAssessmentPolicyPageOk } from './academic-assessment-docs.helper';

/**
 * BP-ASSESSMENT-POLICY-001 routes (US-02.1, FR-001). Admission is feature-02's catalogue grant
 * (lines 147, 148, 149, 153), never a role label (OWNER-GRANT-001, CLAUDE.md rule 10): publish
 * and supersede are the policy capability only and share one per-actor rate-limit bucket
 * (academic-assessment-throttle.decorator.ts); the reads also admit the teacher grant for
 * line 122's staff read of the school's policy versions (assessment-read-actor.helper.ts).
 */
@ApiTags('Academic Structure')
@ApiBearerAuth('supabase-jwt')
@AssessmentPolicyRouteRefusals()
@Controller('academic')
@UseGuards(
  AcademicCatalogueOperationGuard,
  SupabaseGuard,
  SchoolCapabilityGuard,
  RolesGuard,
)
export class AcademicAssessmentPolicyController {
  constructor(private readonly policies: AssessmentPolicyVersionsService) {}

  @Post('assessment-policies')
  @AcademicCatalogueOperation('academic.assessment_policy.publish')
  @SkipRoles()
  @SchoolCapability('BP-ASSESSMENT-POLICY-001')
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
  @SkipRoles()
  @SchoolCapability('BP-ASSESSMENT-POLICY-001')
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
  @SkipRoles()
  @SchoolCapability(...POLICY_READ_CAPABILITIES)
  @ApiOperation({
    summary: 'List policy versions of a school (keyset, limit <= 100)',
  })
  @ApiAssessmentPolicyPageOk()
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
  @SkipRoles()
  @SchoolCapability(...POLICY_READ_CAPABILITIES)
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
