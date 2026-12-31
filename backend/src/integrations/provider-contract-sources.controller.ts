import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { DurableMutation } from '../common/durable-process/durable-mutation.decorator';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { CataloguePublicationService } from '../platform/catalogue-publication.service';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import {
  CatalogueDecisionViewDto,
  CatalogueReceiptDto,
  CatalogueSourceViewDto,
  CatalogueStagedDto,
} from './dto/governed-catalogue-responses.dto';
import {
  CataloguePublishDto,
  CatalogueSourceDecisionDto,
  ProviderContractSourceDto,
} from './dto/governed-catalogue-sources.dto';
import {
  ApiSourceDocs,
  WRITE_LIMIT,
  contractDraft,
  decisionRequest,
  SourceRefPipe,
  sourceRequest,
  sourceView,
} from './governed-catalogue-sources.helper';

/** J138 (feature 55 CS-AC-1..4): platform control plane. A live platform
 * operator grant admits; a second operator reviews. */
@ApiSourceDocs('Integrations - Provider contracts')
@Controller('platform/provider-contracts/sources')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class ProviderContractSourcesController {
  constructor(private readonly publications: CataloguePublicationService) {}

  @Post()
  @RequireMfaProof()
  @DurableMutation('platform.provider_contract.source.stage')
  @Throttle(WRITE_LIMIT)
  @ApiOperation({ summary: 'Stage one immutable contract source' })
  @ProjectedResponse(CatalogueStagedDto, { created: true })
  stage(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ProviderContractSourceDto,
  ) {
    const actorId = requestGrantPrincipalId(req);
    return this.publications.stageSource(actorId, contractDraft(dto, actorId));
  }

  @Get(':sourceRef/versions/:sourceVersion')
  @ApiOperation({ summary: 'Read one contract source version' })
  @ProjectedResponse(CatalogueSourceViewDto)
  async read(
    @Req() req: AuthenticatedRequest,
    @Param('sourceRef', SourceRefPipe) sourceRef: string,
    @Param('sourceVersion', ParseIntPipe) sourceVersion: number,
  ) {
    const actorId = requestGrantPrincipalId(req);
    return sourceView(
      await this.publications.readSource(
        sourceRequest(
          'provider_operation_contracts',
          sourceRef,
          sourceVersion,
          actorId,
        ),
      ),
    );
  }

  @Post(':sourceRef/versions/:sourceVersion/decisions')
  @RequireMfaProof()
  @DurableMutation('platform.provider_contract.source.decide')
  @Throttle(WRITE_LIMIT)
  @ApiOperation({ summary: 'Review or revoke a contract source' })
  @ProjectedResponse(CatalogueDecisionViewDto, { created: true })
  decide(
    @Req() req: AuthenticatedRequest,
    @Param('sourceRef', SourceRefPipe) sourceRef: string,
    @Param('sourceVersion', ParseIntPipe) sourceVersion: number,
    @Body() dto: CatalogueSourceDecisionDto,
  ) {
    const actorId = requestGrantPrincipalId(req);
    return this.publications.decideSource(
      decisionRequest(
        sourceRequest(
          'provider_operation_contracts',
          sourceRef,
          sourceVersion,
          actorId,
        ),
        dto,
      ),
    );
  }

  @Post(':sourceRef/versions/:sourceVersion/publications')
  @RequireMfaProof()
  @DurableMutation('platform.provider_contract.source.publish')
  @Throttle(WRITE_LIMIT)
  @ApiOperation({ summary: 'Publish a reviewed contract source' })
  @ProjectedResponse(CatalogueReceiptDto, { created: true })
  publish(
    @Req() req: AuthenticatedRequest,
    @Param('sourceRef', SourceRefPipe) sourceRef: string,
    @Param('sourceVersion', ParseIntPipe) sourceVersion: number,
    @Body() _intent: CataloguePublishDto,
  ) {
    const actorId = requestGrantPrincipalId(req);
    return this.publications.publish(
      sourceRequest(
        'provider_operation_contracts',
        sourceRef,
        sourceVersion,
        actorId,
      ),
    );
  }
}
