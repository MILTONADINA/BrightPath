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
  InstitutionModelLatestPolicyDraftDto,
  InstitutionModelPolicyDraftResponseDto,
  InstitutionModelPublicationDto,
  InstitutionModelPublishedPolicyDto,
} from './dto/organization-institution-drafts.dto';
import {
  DRAFT_IDEMPOTENCY_HEADER,
  LEAF_PARAM,
} from './organization-institution-drafts.docs';

/** Feature 62 IS-AC1..7: a policy drafted by one holder, published by another. */
@ApiTags('Organization institutions')
@Controller('organization/institutions/:id')
@UseGuards(SupabaseGuard, StoredSchoolCapabilityGuard)
export class OrganizationInstitutionPolicyDraftsController {
  constructor(
    private readonly drafts: OrganizationInstitutionDraftsService,
    private readonly publications: OrganizationInstitutionPublicationsService,
  ) {}

  @Post('policy/drafts')
  @StoredSchoolCapability(CAP.POLICY_PUBLISH)
  @ReplayedThrough(institutionReplayView(CAP.POLICY_PUBLISH))
  @HttpCode(201)
  @ApiParam(LEAF_PARAM)
  @ApiHeader(DRAFT_IDEMPOTENCY_HEADER)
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
  @ApiParam(LEAF_PARAM)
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
  @ApiParam(LEAF_PARAM)
  @ApiHeader(DRAFT_IDEMPOTENCY_HEADER)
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
}
