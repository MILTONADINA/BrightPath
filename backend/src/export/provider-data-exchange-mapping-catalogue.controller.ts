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
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  ExchangeDecisionViewDto,
  ExchangeMappingDecisionDto,
  ExchangeMappingSourceDto,
  ExchangePublicationReceiptDto,
  ExchangeSourceKeyDto,
  ExchangeSourceStateDto,
  ExchangeSourceViewDto,
} from './dto/provider-data-exchange-catalogue.dto';
import { ExchangeMappingApproverGuard } from './provider-data-exchange-catalogue.guard';
import { ExchangeSourceRefPipe } from './provider-data-exchange-source-ref.pipe';
import { ProviderDataExchangeCatalogueService } from './provider-data-exchange-catalogue.service';

const mappingKey = (sourceRef: string, sourceVersion: number) => ({
  family: 'identifier_mappings' as const,
  sourceRef,
  sourceVersion,
});

/** feature 74 FR-013/FR-014: a school's external identifier mappings. */
@ApiTags('Provider data exchange')
@ApiBearerAuth('supabase-jwt')
@Throttle({ medium: { limit: 10, ttl: 60_000 } })
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Not a named approver of this school' })
@Controller('exchange/catalogue/schools/:organizationId/mappings')
@UseGuards(SupabaseGuard, ExchangeMappingApproverGuard)
export class ProviderDataExchangeMappingCatalogueController {
  constructor(
    private readonly catalogue: ProviderDataExchangeCatalogueService,
  ) {}

  @Post('sources')
  @ProjectedResponse(ExchangeSourceStateDto, { created: true })
  stage(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: ExchangeMappingSourceDto,
  ): Promise<ExchangeSourceStateDto> {
    return this.catalogue.stage(requestGrantPrincipalId(req), dto, {
      family: 'identifier_mappings',
      scope: { tenantId: requestTenantId(req), organizationId },
      connection: dto.connection,
      internalId: dto.internal_id,
      externalId: dto.external_id,
      effectiveFrom: dto.mapping_effective_from,
      effectiveTo: dto.mapping_effective_to ?? null,
      provenance: dto.provenance_ref,
      verifiedEvidenceRef: dto.verified_evidence_ref,
    });
  }

  @Post('decisions')
  @ProjectedResponse(ExchangeDecisionViewDto, { created: true })
  decide(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: ExchangeMappingDecisionDto,
  ): Promise<ExchangeDecisionViewDto> {
    return this.catalogue.decide(
      requestGrantPrincipalId(req),
      mappingKey(dto.source_ref, dto.source_version),
      { tenantId: requestTenantId(req), organizationId },
      dto,
      dto.effective_to,
    );
  }

  @Post('publications')
  @ProjectedResponse(ExchangePublicationReceiptDto, { created: true })
  publish(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: ExchangeSourceKeyDto,
  ): Promise<ExchangePublicationReceiptDto> {
    return this.catalogue.publish(
      requestGrantPrincipalId(req),
      mappingKey(dto.source_ref, dto.source_version),
      { tenantId: requestTenantId(req), organizationId },
    );
  }

  @Get('sources/:sourceRef/:sourceVersion')
  @ProjectedResponse(ExchangeSourceViewDto)
  read(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('sourceRef', ExchangeSourceRefPipe) sourceRef: string,
    @Param('sourceVersion', ParseIntPipe) sourceVersion: number,
  ): Promise<ExchangeSourceViewDto> {
    return this.catalogue.read(mappingKey(sourceRef, sourceVersion), {
      tenantId: requestTenantId(req),
      organizationId,
    });
  }
}
