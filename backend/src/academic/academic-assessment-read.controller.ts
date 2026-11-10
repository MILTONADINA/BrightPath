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
  ApiTags,
} from '@nestjs/swagger';
import { requireTenantId } from '../common/require-tenant-id';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AssessmentDefinitionBindingService } from './assessment-definition-binding.service';
import { assessmentReadActor } from './assessment-read-actor.helper';
import {
  ACADEMIC_DEFINE_ROLES,
  ACADEMIC_POLICY_ROLES,
  type AcademicRequest,
} from './academic-structure.helper';
import {
  AssessmentListQueryDto,
  AssessmentPreviewDto,
  AssessmentVersionListQueryDto,
  PreviewAssessmentDto,
} from './dto/academic-structure.dto';

const READ_ROLES = [...ACADEMIC_POLICY_ROLES, ...ACADEMIC_DEFINE_ROLES];

/**
 * BP-ASSESSMENT-DEFINE-001 read routes (US-02.2, FR-002), relative to /api/v1: keyset list,
 * version history and the non-authoritative preview. Writes live in AcademicStructureController.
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
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicAssessmentReadController {
  constructor(
    private readonly definitions: AssessmentDefinitionBindingService,
  ) {}

  @Get('assessments')
  @Roles(...READ_ROLES)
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
  @Roles(...READ_ROLES)
  @ApiOperation({
    summary: 'Read-only version history of one definition (limit <= 100)',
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
  @HttpCode(200)
  @Roles(...ACADEMIC_DEFINE_ROLES)
  @ApiOperation({
    summary:
      'Preview a contribution from exact source values; nothing is stored (preview: true)',
  })
  @ApiOkResponse({ type: AssessmentPreviewDto })
  preview(
    @Request() req: AcademicRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PreviewAssessmentDto,
  ) {
    return this.definitions.preview(
      id,
      dto,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
      assessmentReadActor(req),
    );
  }
}
