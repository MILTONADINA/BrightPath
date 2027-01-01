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
  InstitutionModelDraftPolicyDto,
  InstitutionModelDraftTaxonomyDto,
  InstitutionModelLatestPolicyDraftDto,
  InstitutionModelLatestTaxonomyDraftDto,
  InstitutionModelPolicyDraftResponseDto,
  InstitutionModelPublicationDto,
  InstitutionModelPublishedPolicyDto,
  InstitutionModelPublishedTaxonomyDto,
  InstitutionModelTaxonomyDraftResponseDto,
} from './dto/organization-institution-drafts.dto';

const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: true,
  description:
    'Bound to intent_id; a reused key with a different body answers 409.',
};
const LEAF = {
  name: 'id',
  format: 'uuid',
  description: 'Leaf organization id',
};

/** Feature 62 IS-AC1..7: draft by one holder, publication by another. */
@ApiTags('Organization institutions')
@Controller('organization/institutions/:id')
@UseGuards(SupabaseGuard, StoredSchoolCapabilityGuard)
export class OrganizationInstitutionDraftsController {
  constructor(
    private readonly drafts: OrganizationInstitutionDraftsService,
    private readonly publications: OrganizationInstitutionPublicationsService,
  ) {}

  @Post('policy/drafts')
  @StoredSchoolCapability(CAP.POLICY_PUBLISH)
  @ReplayedThrough(institutionReplayView(CAP.POLICY_PUBLISH))
  @HttpCode(201)
  @ApiParam(LEAF)
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({
    summary: 'Save a policy draft for another person to publish',
  })
  @ApiCreatedResponse({ type: InstitutionModelPolicyDraftResponseDto })
  draftPolicy(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: InstitutionModelDraftPolicyDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ) {
    requireIdempotencyKey(key ?? legacyKey);
    return this.drafts.draftPolicy(setupActorOf(req), id, dto);
  }

  @Get('policy/draft')
  @StoredSchoolCapability(CAP.POLICY_PUBLISH, CAP.POLICY_READ)
  @ApiParam(LEAF)
  @ApiOperation({ summary: 'The newest unpublished policy draft, or none' })
  @ApiOkResponse({ type: InstitutionModelLatestPolicyDraftDto })
  policyDraft(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.drafts.latestPolicyDraft(setupActorOf(req), id);
  }

  @Post('policy/publications')
  @StoredSchoolCapability(CAP.POLICY_PUBLISH)
  @ReplayedThrough(institutionReplayView(CAP.POLICY_PUBLISH))
  @HttpCode(201)
  @ApiParam(LEAF)
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Publish the reviewed draft of another person' })
  @ApiCreatedResponse({ type: InstitutionModelPublishedPolicyDto })
  publishPolicy(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: InstitutionModelPublicationDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ) {
    return this.publications.publishPolicy(
      setupActorOf(req),
      id,
      dto,
      requireIdempotencyKey(key ?? legacyKey),
    );
  }

  @Post('taxonomy-drafts')
  @StoredSchoolCapability(CAP.TAXONOMY_APPEND)
  @ReplayedThrough(institutionReplayView(CAP.TAXONOMY_APPEND))
  @HttpCode(201)
  @ApiParam(LEAF)
  @ApiHeader(IDEMPOTENCY_HEADER)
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
  @ApiParam(LEAF)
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
  @ApiParam(LEAF)
  @ApiHeader(IDEMPOTENCY_HEADER)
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
