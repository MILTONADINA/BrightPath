import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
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
import { PreviewAssessmentApi } from './academic-assessment-throttle.decorator';
import { AssessmentDefinitionBindingService } from './assessment-definition-binding.service';
import {
  assessmentReadActor,
  DEFINITION_LIST_CAPABILITIES,
  DEFINITION_PREVIEW_CAPABILITIES,
} from './assessment-read-actor.helper';
import type { AcademicRequest } from './academic-structure.helper';
import {
  AssessmentListQueryDto,
  AssessmentVersionListQueryDto,
  AssessmentPreviewDto,
  PreviewAssessmentDto,
} from './dto/academic-structure.dto';

/**
 * BP-ASSESSMENT-DEFINE-001 (lines 152, 154) and BP-ASSESSMENT-POLICY-001 (line 155) read routes
 * of feature-02, relative to /api/v1: keyset list, version history, non-authoritative preview.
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
export class AcademicAssessmentReadController {
  constructor(
    private readonly definitions: AssessmentDefinitionBindingService,
  ) {}

  @Get('assessments')
  @AcademicCatalogueOperation('academic.assessment_definition.list')
  // feature-02 API table line 154 gives this row to BP-ASSESSMENT-DEFINE-001: admitted by the
  // catalogue grant (OWNER-GRANT-001), never a role label (CLAUDE.md rule 10). Line 122 keeps the
  // teacher read: a teacher grant carries BP-GRADE-DRAFT-001 and stays scoped to the assigned
  // subject/cohort (assessment-read-actor.helper.ts), never the whole leaf.
  @SkipRoles()
  @UseGuards(SchoolCapabilityGuard)
  @SchoolCapability(...DEFINITION_LIST_CAPABILITIES)
  @ApiOperation({
    summary: 'List assessment definitions of one period (keyset, limit <= 100)',
  })
  @ApiOkResponse({
    description:
      'Keyset page of AssessmentDefinitionVersionDto (latest version each)',
  })
  list(
    @Request() req: AcademicRequest,
    @Query() query: AssessmentListQueryDto,
  ) {
    return this.definitions.list(
      query,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
      assessmentReadActor(req),
    );
  }

  @Get('assessments/:id/versions')
  @AcademicCatalogueOperation('academic.assessment_definition.versions')
  // feature-02 API table line 152 gives this row to BP-ASSESSMENT-DEFINE-001: admitted by the
  // catalogue grant (OWNER-GRANT-001), never a role label (CLAUDE.md rule 10).
  @SkipRoles()
  @UseGuards(SchoolCapabilityGuard)
  @SchoolCapability('BP-ASSESSMENT-DEFINE-001')
  @ApiOperation({
    summary: 'Read-only version history of one definition (limit <= 100)',
  })
  @ApiOkResponse({
    description: 'Keyset page of AssessmentDefinitionVersionDto, oldest first',
  })
  versions(
    @Request() req: AcademicRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: AssessmentVersionListQueryDto,
  ) {
    return this.definitions.versions(
      id,
      query,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
      assessmentReadActor(req),
    );
  }

  @Post('assessments/:id/preview')
  @AcademicCatalogueOperation('academic.assessment_definition.preview')
  @HttpCode(200)
  // feature-02 API table line 155 gives this row to BP-ASSESSMENT-POLICY-001: admitted by the
  // catalogue grant, never a role label. The teacher read of line 122 keeps its assigned-pair
  // scope through the BP-GRADE-DRAFT-001 grant (preview writes nothing).
  @SkipRoles()
  @UseGuards(SchoolCapabilityGuard)
  @SchoolCapability(...DEFINITION_PREVIEW_CAPABILITIES)
  @PreviewAssessmentApi()
  @ApiOkResponse({ type: AssessmentPreviewDto })
  preview(
    @Request() req: AcademicRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PreviewAssessmentDto,
  ): Promise<AssessmentPreviewDto> {
    return this.definitions.preview(
      id,
      dto,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
      assessmentReadActor(req),
    );
  }
}
