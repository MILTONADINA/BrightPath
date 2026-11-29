import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UniversityResearchDraftsService } from './university-research-drafts.service';
import { UniversityResearchDraftAccessService } from './university-research-draft-access.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  CreateResearchDraftDto,
  DraftCapabilityQueryDto,
  DraftScanResultDto,
} from './dto/university-research-drafts.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { researchGrantContext } from './research-grant-context.helper';
import {
  ApiResearchDraftCapabilityOk,
  ApiResearchDraftCreated,
  ApiResearchDraftScanCreated,
} from './university-research-drafts-docs.helper';

const SUPERVISOR_ROLES = [
  UserRole.ADMIN,
  UserRole.HOD,
  UserRole.SENIOR_LECTURER,
  UserRole.LECTURER,
] as const;

const SCANNER_ROLES = [UserRole.ADMIN, UserRole.REGISTRAR] as const;

const HOLDER_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
  UserRole.HOD,
  UserRole.SENIOR_LECTURER,
  UserRole.LECTURER,
] as const;

/**
 * UniversityResearchDraftsController - FR-009 / FR-010. Draft revisions are
 * registered by the assigned supervisor, scanned once, and shared only as exact,
 * short-lived capabilities to a holder with draft_access.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchDraftsController {
  constructor(
    private readonly service: UniversityResearchDraftsService,
    private readonly access: UniversityResearchDraftAccessService,
  ) {}

  @Post(':id/drafts')
  @Roles(...SUPERVISOR_ROLES)
  @ApiOperation({
    summary:
      'Register one exact, content-addressed draft revision in quarantine (assigned supervisor)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResearchDraftCreated()
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({
    status: 409,
    description: 'RESEARCH.VERSION.CONFLICT or RESEARCH.INTENT.CONFLICT',
  })
  createDraft(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateResearchDraftDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.createDraft(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }

  @Post(':id/drafts/:draftId/scan')
  @Roles(...SCANNER_ROLES)
  @ApiOperation({
    summary: 'Record the quarantine scan outcome of a draft (once)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'draftId', format: 'uuid' })
  @ApiResearchDraftScanCreated()
  @ApiResponse({ status: 404, description: 'Draft not found' })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  recordScan(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: DraftScanResultDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.access.recordScan(
      universityAuthorizationContext(req),
      id,
      draftId,
      dto,
    );
  }

  @Get(':id/drafts/:draftId/capability')
  @Roles(...HOLDER_ROLES)
  @ApiOperation({
    summary:
      'Issue an exact, short-lived capability for a usable draft to a holder with draft_access',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'draftId', format: 'uuid' })
  @ApiResearchDraftCapabilityOk()
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 409, description: 'RESEARCH.DRAFT.NOT_USABLE' })
  capability(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Query() query: DraftCapabilityQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.access.capability(
      researchGrantContext(req),
      id,
      draftId,
      query.ttl_seconds,
    );
  }
}
