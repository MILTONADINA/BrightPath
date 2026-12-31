/** The request bodies of the platform exchange catalogues as projections. */
import type {
  ExchangeConnectionProjection,
  ExchangeSchemaProjection,
} from '../platform/catalogue-publication.types';
import type {
  ExchangeConnectionSourceDto,
  ExchangeSchemaSourceDto,
} from './dto/provider-data-exchange-catalogue.dto';

export function connectionProjection(
  dto: ExchangeConnectionSourceDto,
): ExchangeConnectionProjection {
  return {
    family: 'exchange_connections',
    connection: dto.connection,
    kind: dto.kind,
    legalOwner: dto.legal_owner,
    certificationRef: dto.certification_ref,
    schemaAuthorityRef: dto.schema_authority_ref,
    correctionContractRef: dto.correction_contract_ref,
    disclosureContractRef: dto.disclosure_contract_ref,
    evidence: Object.fromEntries(
      Object.entries(dto.evidence ?? {}).filter(([, ref]) => ref),
    ),
  };
}

export function schemaProjection(
  dto: ExchangeSchemaSourceDto,
): ExchangeSchemaProjection {
  return {
    family: 'exchange_schema_versions',
    connection: dto.connection,
    connectionPublicationId: dto.connection_publication_id,
    version: dto.version,
    effectiveFrom: dto.schema_effective_from,
    effectiveTo: dto.schema_effective_to ?? null,
    legalOwner: dto.legal_owner,
    certificationStatus: dto.certification_status,
  };
}
