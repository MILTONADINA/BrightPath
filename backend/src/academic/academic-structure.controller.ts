import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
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
import { AssessmentDefinitionBindingService } from './assessment-definition-binding.service';
import {
  ACADEMIC_DEFINE_ROLES,
  ACADEMIC_POLICY_ROLES,
  requireAcademicIdempotencyKey,
} from './academic-structure.helper';
import {
  AssessmentDefinitionVersionDto,
  AssessmentListQueryDto,
  AssessmentPreviewDto,
  AssessmentVersionListQueryDto,
  ChangeAssessmentDto,
  ChangeAssessmentResponseDto,
  DefineAssessmentDto,
  PreviewAssessmentDto,
} from './dto/academic-structure.dto';

type AcademicRequest = {
  user: { sub?: string; tenant_id?: string };
  organizationScope?: ActorOrganizationScope;
};

const READ_ROLES = [...ACADEMIC_POLICY_ROLES, ...ACADEMIC_DEFINE_ROLES];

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
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicStructureController {
  constructor(
    private readonly definitions: AssessmentDefinitionBindingService,
  ) {}

  @Post('assessments')
  @Roles(...ACADEMIC_DEFINE_ROLES)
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
    requireAcademicIdempotencyKey(key);
    return this.definitions.define(
      requireActorId(req.user.sub),
      dto,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Put('assessments/:id')
  @HttpCode(201)
  @Roles(...ACADEMIC_DEFINE_ROLES)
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
    requireAcademicIdempotencyKey(key);
    return this.definitions.change(
      requireActorId(req.user.sub),
      id,
      dto,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }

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
    requireActorId(req.user.sub);
    return this.definitions.preview(
      id,
      dto,
      req.organizationScope,
      requireTenantId(req.user.tenant_id),
    );
  }
}
