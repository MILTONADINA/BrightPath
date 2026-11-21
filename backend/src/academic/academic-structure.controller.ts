import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnprocessableEntityResponse,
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
import { AcademicCatalogueOperationGuard } from './academic-catalogue-operation.guard';
import { AssessmentDefinitionBindingService } from './assessment-definition-binding.service';
import {
  type AcademicRequest,
  requireAcademicIdempotencyKey,
} from './academic-structure.helper';
import {
  AssessmentDefinitionVersionDto,
  ChangeAssessmentDto,
  ChangeAssessmentResponseDto,
  DefineAssessmentDto,
} from './dto/academic-structure.dto';

/**
 * BP-ASSESSMENT-DEFINE-001 routes (US-02.2, FR-002, FR-005), relative to /api/v1. Thin: DTO
 * binding, capability, Idempotency-Key and Swagger; the rules live in the services and helpers.
 */
@ApiTags('Academic Structure')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({
  description: 'No capability or live assignment for this school',
})
@ApiNotFoundResponse({
  description: 'Unknown, foreign or out-of-scope record (identical body)',
})
@Controller('academic')
@ApiServiceUnavailableResponse({
  description:
    'RELEASE_AUTHORITY_UNAVAILABLE: not admitted by the release profile',
})
@UseGuards(AcademicCatalogueOperationGuard, SupabaseGuard, RolesGuard)
export class AcademicStructureController {
  constructor(
    private readonly definitions: AssessmentDefinitionBindingService,
  ) {}

  @Post('assessments')
  @AcademicCatalogueOperation('academic.assessment_definition.define')
  // Admission is the catalogue grant (OWNER-GRANT-001), never a role label (CLAUDE.md rule 10).
  @SkipRoles()
  @UseGuards(SchoolCapabilityGuard)
  @SchoolCapability('BP-ASSESSMENT-DEFINE-001')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary:
      'Define an assessment bound to the current policy version (BP-ASSESSMENT-DEFINE-001)',
  })
  @ApiUnprocessableEntityResponse({
    description: 'MAX_NOT_POSITIVE, WEIGHT_INVALID, DATE_INVALID, POLICY_STALE',
  })
  @ApiCreatedResponse({ type: AssessmentDefinitionVersionDto })
  @ApiConflictResponse({ description: 'COLLISION' })
  define(
    @Request() req: AcademicRequest,
    @Body() dto: DefineAssessmentDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<AssessmentDefinitionVersionDto> {
    return this.definitions.define(
      requireActorId(req.user.sub),
      dto,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
      requireAcademicIdempotencyKey(key),
    );
  }

  @Put('assessments/:id')
  @AcademicCatalogueOperation('academic.assessment_definition.change')
  @HttpCode(201)
  // Admission is the catalogue grant (OWNER-GRANT-001), never a role label (CLAUDE.md rule 10).
  @SkipRoles()
  @UseGuards(SchoolCapabilityGuard)
  @SchoolCapability('BP-ASSESSMENT-DEFINE-001')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary: 'Change a definition: writes version N+1 and keeps version N',
  })
  @ApiConflictResponse({ description: 'STALE_BASE_VERSION (nothing written)' })
  @ApiCreatedResponse({
    type: ChangeAssessmentResponseDto,
    description:
      'New version; in_use and prior_version_retained report the in-use change',
  })
  change(
    @Request() req: AcademicRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeAssessmentDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<ChangeAssessmentResponseDto> {
    return this.definitions.change(
      requireActorId(req.user.sub),
      id,
      dto,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
      requireAcademicIdempotencyKey(key),
    );
  }
}
