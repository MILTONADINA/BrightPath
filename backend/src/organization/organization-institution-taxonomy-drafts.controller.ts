import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../auth/role-grants/stored-school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { INSTITUTION_SETUP_CAPABILITIES as CAP } from '../common/capabilities/institution-model-setup.capabilities';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { OrganizationInstitutionDraftsService } from './organization-institution-drafts.service';
import { OrganizationInstitutionPublicationsService } from './organization-institution-publications.service';
import { institutionReplayView } from './organization-institution-replay-view.helper';
import {
  requireIdempotencyKey,
  setupActorOf,
} from './organization-institutions-scope.helper';
import {
  InstitutionModelDraftTaxonomyDto,
  InstitutionModelLatestTaxonomyDraftDto,
  InstitutionModelPublicationDto,
  InstitutionModelPublishedTaxonomyDto,
  InstitutionModelTaxonomyDraftResponseDto,
} from './dto/organization-institution-drafts.dto';
import {
  DRAFT_IDEMPOTENCY_HEADER,
  LEAF_PARAM,
} from './organization-institution-drafts.docs';

/** Feature 62 IS-AC1..7: a classification drafted by one, published by another. */
@ApiTags('Organization institutions')
@Controller('organization/institutions/:id')
@UseGuards(SupabaseGuard, StoredSchoolCapabilityGuard)
export class OrganizationInstitutionTaxonomyDraftsController {
  constructor(
    private readonly drafts: OrganizationInstitutionDraftsService,
    private readonly publications: OrganizationInstitutionPublicationsService,
  ) {}

  @Post('taxonomy-drafts')
  @StoredSchoolCapability(CAP.TAXONOMY_APPEND)
  @ReplayedThrough(institutionReplayView(CAP.TAXONOMY_APPEND))
  @HttpCode(201)
  @ApiParam(LEAF_PARAM)
  @ApiHeader(DRAFT_IDEMPOTENCY_HEADER)
  @ApiOperation({
    summary: 'Save a classification draft for another person to publish',
  })
  @ApiCreatedResponse({ type: InstitutionModelTaxonomyDraftResponseDto })
  draftTaxonomy(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: InstitutionModelDraftTaxonomyDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ) {
    requireIdempotencyKey(key ?? legacyKey);
    return this.drafts.draftTaxonomy(setupActorOf(req), id, dto);
  }

  @Get('taxonomy-draft')
  @StoredSchoolCapability(CAP.TAXONOMY_APPEND, CAP.TAXONOMY_READ)
  @ApiParam(LEAF_PARAM)
  @ApiOperation({
    summary: 'The newest unpublished classification draft, or none',
  })
  @ApiOkResponse({ type: InstitutionModelLatestTaxonomyDraftDto })
  taxonomyDraft(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.drafts.latestTaxonomyDraft(setupActorOf(req), id);
  }

  @Post('taxonomy-publications')
  @StoredSchoolCapability(CAP.TAXONOMY_APPEND)
  @ReplayedThrough(institutionReplayView(CAP.TAXONOMY_APPEND))
  @HttpCode(201)
  @ApiParam(LEAF_PARAM)
  @ApiHeader(DRAFT_IDEMPOTENCY_HEADER)
  @ApiOperation({
    summary: 'Publish the reviewed classification draft of another person',
  })
  @ApiCreatedResponse({ type: InstitutionModelPublishedTaxonomyDto })
  publishTaxonomy(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: InstitutionModelPublicationDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ) {
    return this.publications.publishTaxonomy(
      setupActorOf(req),
      id,
      dto,
      requireIdempotencyKey(key ?? legacyKey),
    );
  }
}
