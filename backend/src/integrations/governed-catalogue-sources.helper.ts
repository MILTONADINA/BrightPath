import {
  applyDecorators,
  BadRequestException,
  type PipeTransform,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { CatalogueSourceDraft } from '../platform/catalogue-publication-source.helper';
import { catalogueIdentity } from '../platform/catalogue-publication-validation.helper';
import type {
  CatalogueProjection,
  PublicationFamily,
  PublicationRequest,
} from '../platform/catalogue-publication.types';
import {
  SOURCE_REF,
  type CatalogueSourceDecisionDto,
  type CatalogueSourceEnvelopeDto,
  type ProviderContractSourceDto,
  type VideoEvidenceSourceDto,
} from './dto/governed-catalogue-sources.dto';

export const WRITE_LIMIT = { long: { limit: 20, ttl: 60_000 } };

/** The documentation both source controllers publish. */
export const ApiSourceDocs = (tag: string) =>
  applyDecorators(
    ApiTags(tag),
    ApiBearerAuth('supabase-jwt'),
    ApiUnauthorizedResponse({ description: 'Unauthorized' }),
    ApiForbiddenResponse({ description: 'Forbidden' }),
    ApiConflictResponse({ description: 'CATALOGUE_* refusal' }),
  );

export class SourceRefPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!SOURCE_REF.test(value))
      throw new BadRequestException('Invalid source reference');
    return value;
  }
}

function draftOf(
  dto: CatalogueSourceEnvelopeDto,
  authorId: string,
  projection: CatalogueProjection,
): CatalogueSourceDraft {
  return {
    sourceRef: dto.sourceRef,
    sourceVersion: dto.sourceVersion,
    publicationVersion: dto.publicationVersion,
    provenanceRef: dto.provenanceRef,
    reason: dto.reason,
    effectiveFrom: new Date(dto.effectiveFrom),
    effectiveTo: new Date(dto.effectiveTo),
    supersedesId: dto.supersedesId ?? null,
    authorId,
    catalogueKey: catalogueIdentity(projection),
    projection,
  };
}

/** The contract version is the publication version; a row is never enabled. */
export function contractDraft(
  dto: ProviderContractSourceDto,
  authorId: string,
): CatalogueSourceDraft {
  return draftOf(dto, authorId, {
    family: 'provider_operation_contracts',
    providerOperation: dto.providerOperation,
    contractVersion: dto.publicationVersion,
    callbackClass: dto.callbackClass,
    algorithm: dto.algorithm,
    replayWindowSeconds: dto.replayWindowSeconds,
    payloadMaxBytes: dto.payloadMaxBytes,
  });
}

export function videoDraft(
  dto: VideoEvidenceSourceDto,
  authorId: string,
  scope: { tenantId: string; organizationId: string },
): CatalogueSourceDraft {
  return draftOf(dto, authorId, {
    family: 'lms_video_provider_profiles',
    scope,
    operation: dto.operation,
    profileVersion: dto.publicationVersion,
    providerRef: dto.providerRef ?? null,
    accountRef: dto.accountRef ?? null,
    countryCode: dto.countryCode ?? null,
    agePolicyRef: dto.agePolicyRef ?? null,
    privacyEvidenceRef: dto.privacyEvidenceRef ?? null,
    accessibilityEvidenceRef: dto.accessibilityEvidenceRef ?? null,
    custodyRef: dto.custodyRef ?? null,
    webhookReconciliationRef: dto.webhookReconciliationRef ?? null,
    outageRef: dto.outageRef ?? null,
    residencyRetentionRef: dto.residencyRetentionRef ?? null,
    costOwnerRef: dto.costOwnerRef ?? null,
    killSwitchRef: dto.killSwitchRef ?? null,
    killSwitchTripped: dto.killSwitchTripped,
  });
}

export const sourceRequest = (
  family: PublicationFamily,
  sourceRef: string,
  sourceVersion: number,
  actorId: string,
): PublicationRequest => ({ family, sourceRef, sourceVersion, actorId });

export const decisionRequest = (
  request: PublicationRequest,
  dto: CatalogueSourceDecisionDto,
) => ({
  ...request,
  decision: dto.decision,
  reviewRef: dto.reviewRef,
  reason: dto.reason,
});

/** The read route answers the stored draft with its latest decision. */
export function sourceView<D>(read: {
  body: object & { authorId: string };
  decision: D;
}) {
  return { ...read.body, decision: read.decision };
}
