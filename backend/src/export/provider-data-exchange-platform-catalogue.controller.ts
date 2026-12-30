import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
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
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  ExchangeConnectionSourceDto,
  ExchangeDecisionViewDto,
  ExchangePlatformDecisionDto,
  ExchangePlatformPublicationDto,
  ExchangePublicationReceiptDto,
  ExchangeSchemaActivationDto,
  ExchangeSchemaSourceDto,
  ExchangeSourceKeyDto,
  ExchangeSourceStateDto,
  ExchangeSourceViewDto,
  PLATFORM_EXCHANGE_FAMILIES,
  type PlatformExchangeFamily,
} from './dto/provider-data-exchange-catalogue.dto';
import { ExchangePlatformCatalogueGuard } from './provider-data-exchange-catalogue.guard';
import { ExchangeSourceRefPipe } from './provider-data-exchange-source-ref.pipe';
import { ProviderDataExchangeCatalogueService } from './provider-data-exchange-catalogue.service';

/** feature 74 FR-011/FR-012/FR-014: the platform-owned exchange catalogues. */
@ApiTags('Provider data exchange')
@ApiBearerAuth('supabase-jwt')
@Throttle({ medium: { limit: 10, ttl: 60_000 } })
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'No live platform operator grant' })
@Controller('exchange/catalogue')
@UseGuards(SupabaseGuard, ExchangePlatformCatalogueGuard)
export class ProviderDataExchangePlatformCatalogueController {
  constructor(
    private readonly catalogue: ProviderDataExchangeCatalogueService,
  ) {}

  @Post('connections')
  @ProjectedResponse(ExchangeSourceStateDto, { created: true })
  stageConnection(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ExchangeConnectionSourceDto,
  ): Promise<ExchangeSourceStateDto> {
    return this.catalogue.stage(requestGrantPrincipalId(req), dto, {
      family: 'exchange_connections',
      connection: dto.connection,
      kind: dto.kind,
      legalOwner: dto.legal_owner,
      certificationRef: dto.certification_ref,
      schemaAuthorityRef: dto.schema_authority_ref,
      correctionContractRef: dto.correction_contract_ref,
      disclosureContractRef: dto.disclosure_contract_ref,
      // Unset class fields are not evidence.
      evidence: Object.fromEntries(
        Object.entries(dto.evidence ?? {}).filter(([, ref]) => ref),
      ),
    });
  }

  @Post('schema-versions')
  @ProjectedResponse(ExchangeSourceStateDto, { created: true })
  stageSchemaVersion(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ExchangeSchemaSourceDto,
  ): Promise<ExchangeSourceStateDto> {
    return this.catalogue.stage(requestGrantPrincipalId(req), dto, {
      family: 'exchange_schema_versions',
      connection: dto.connection,
      connectionPublicationId: dto.connection_publication_id,
      version: dto.version,
      effectiveFrom: dto.schema_effective_from,
      effectiveTo: dto.schema_effective_to ?? null,
      legalOwner: dto.legal_owner,
      certificationStatus: dto.certification_status,
    });
  }

  @Post('sources/decisions')
  @ProjectedResponse(ExchangeDecisionViewDto, { created: true })
  decide(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ExchangePlatformDecisionDto,
  ): Promise<ExchangeDecisionViewDto> {
    return this.catalogue.decide(
      requestGrantPrincipalId(req),
      {
        family: dto.family,
        sourceRef: dto.source_ref,
        sourceVersion: dto.source_version,
      },
      null,
      dto,
    );
  }

  @Post('sources/publications')
  @ProjectedResponse(ExchangePublicationReceiptDto, { created: true })
  publish(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ExchangePlatformPublicationDto,
  ): Promise<ExchangePublicationReceiptDto> {
    return this.catalogue.publish(
      requestGrantPrincipalId(req),
      {
        family: dto.family,
        sourceRef: dto.source_ref,
        sourceVersion: dto.source_version,
      },
      null,
    );
  }

  @Post('schema-versions/activations')
  @ProjectedResponse(ExchangeSchemaActivationDto, { created: true })
  activate(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ExchangeSourceKeyDto,
  ): Promise<ExchangeSchemaActivationDto> {
    return this.catalogue.activate(requestGrantPrincipalId(req), {
      family: 'exchange_schema_versions',
      sourceRef: dto.source_ref,
      sourceVersion: dto.source_version,
    });
  }

  @Get('sources/:family/:sourceRef/:sourceVersion')
  @ProjectedResponse(ExchangeSourceViewDto)
  read(
    @Param('family', new ParseEnumPipe(PLATFORM_EXCHANGE_FAMILIES))
    family: PlatformExchangeFamily,
    @Param('sourceRef', ExchangeSourceRefPipe) sourceRef: string,
    @Param('sourceVersion', ParseIntPipe) sourceVersion: number,
  ): Promise<ExchangeSourceViewDto> {
    return this.catalogue.read({ family, sourceRef, sourceVersion }, null);
  }
}
