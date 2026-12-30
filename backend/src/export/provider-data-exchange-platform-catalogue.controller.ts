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
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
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
  @ApiCreatedResponse({ type: ExchangeSourceStateDto })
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
      evidence: dto.evidence,
    });
  }

  @Post('schema-versions')
  @ApiCreatedResponse({ type: ExchangeSourceStateDto })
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
  @ApiCreatedResponse({ type: ExchangeDecisionViewDto })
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
  @ApiCreatedResponse({ type: ExchangePublicationReceiptDto })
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
  @ApiCreatedResponse({ type: ExchangeSchemaActivationDto })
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
  @ApiOkResponse({ type: ExchangeSourceViewDto })
  read(
    @Param('family', new ParseEnumPipe(PLATFORM_EXCHANGE_FAMILIES))
    family: PlatformExchangeFamily,
    @Param('sourceRef') sourceRef: string,
    @Param('sourceVersion', ParseIntPipe) sourceVersion: number,
  ): Promise<ExchangeSourceViewDto> {
    return this.catalogue.read({ family, sourceRef, sourceVersion }, null);
  }
}
