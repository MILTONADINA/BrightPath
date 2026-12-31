import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ApproverPathSchoolGuard } from '../approver-grants/approver-path-school.guard';
import { canonicalSchoolId } from '../auth/canonical-ids.helper';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { DurableMutation } from '../common/durable-process/durable-mutation.decorator';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { CataloguePublicationService } from '../platform/catalogue-publication.service';
import {
  CatalogueDecisionViewDto,
  CatalogueReceiptDto,
  CatalogueSourceViewDto,
  CatalogueStagedDto,
} from './dto/governed-catalogue-responses.dto';
import {
  CataloguePublishDto,
  CatalogueSourceDecisionDto,
  VideoEvidenceSourceDto,
} from './dto/governed-catalogue-sources.dto';
import {
  ApiSourceDocs,
  WRITE_LIMIT,
  videoDraft,
  decisionRequest,
  SourceRefPipe,
  sourceRequest,
  sourceView,
} from './governed-catalogue-sources.helper';

/** J192 (VE-AC-1..4): the guard only narrows; named approvers are asked inside. */
@ApiSourceDocs('Integrations - Video evidence')
@Controller('integrations/video/schools/:organizationId/evidence-sources')
@UseGuards(SupabaseGuard, ApproverPathSchoolGuard)
export class VideoEvidenceSourcesController {
  constructor(private readonly publications: CataloguePublicationService) {}

  @Post()
  @RequireMfaProof()
  @DurableMutation('lms.video_evidence.source.stage')
  @Throttle(WRITE_LIMIT)
  @ApiOperation({ summary: 'Stage one immutable video evidence source' })
  @ProjectedResponse(CatalogueStagedDto, { created: true })
  stage(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: VideoEvidenceSourceDto,
  ) {
    const actorId = requestGrantPrincipalId(req);
    return this.publications.stageSource(
      actorId,
      videoDraft(dto, actorId, {
        tenantId: requestTenantId(req),
        organizationId: canonicalSchoolId(organizationId),
      }),
    );
  }

  @Get(':sourceRef/versions/:sourceVersion')
  @ApiOperation({ summary: 'Read one video evidence source version' })
  @ProjectedResponse(CatalogueSourceViewDto)
  async read(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('sourceRef', SourceRefPipe) sourceRef: string,
    @Param('sourceVersion', ParseIntPipe) sourceVersion: number,
  ) {
    const actorId = requestGrantPrincipalId(req);
    return sourceView(
      await this.publications.readSource(
        sourceRequest(
          'lms_video_provider_profiles',
          sourceRef,
          sourceVersion,
          actorId,
        ),
        canonicalSchoolId(organizationId),
      ),
    );
  }

  @Post(':sourceRef/versions/:sourceVersion/decisions')
  @RequireMfaProof()
  @DurableMutation('lms.video_evidence.source.decide')
  @Throttle(WRITE_LIMIT)
  @ApiOperation({ summary: 'Review or revoke a video evidence source' })
  @ProjectedResponse(CatalogueDecisionViewDto, { created: true })
  decide(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('sourceRef', SourceRefPipe) sourceRef: string,
    @Param('sourceVersion', ParseIntPipe) sourceVersion: number,
    @Body() dto: CatalogueSourceDecisionDto,
  ) {
    const actorId = requestGrantPrincipalId(req);
    return this.publications.decideSource(
      decisionRequest(
        sourceRequest(
          'lms_video_provider_profiles',
          sourceRef,
          sourceVersion,
          actorId,
        ),
        dto,
      ),
      canonicalSchoolId(organizationId),
    );
  }

  @Post(':sourceRef/versions/:sourceVersion/publications')
  @RequireMfaProof()
  @DurableMutation('lms.video_evidence.source.publish')
  @Throttle(WRITE_LIMIT)
  @ApiOperation({ summary: 'Publish a reviewed video evidence source' })
  @ProjectedResponse(CatalogueReceiptDto, { created: true })
  publish(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('sourceRef', SourceRefPipe) sourceRef: string,
    @Param('sourceVersion', ParseIntPipe) sourceVersion: number,
    @Body() _intent: CataloguePublishDto,
  ) {
    const actorId = requestGrantPrincipalId(req);
    return this.publications.publish(
      sourceRequest(
        'lms_video_provider_profiles',
        sourceRef,
        sourceVersion,
        actorId,
      ),
      canonicalSchoolId(organizationId),
    );
  }
}
