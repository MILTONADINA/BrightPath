import type { Prisma } from '@prisma/client';
import type { ExchangeEvidenceKey } from '../common/graph-provider-data-exchange-policy-helper';

/** No caller-supplied configuration is accepted by the publication entry point. */
export interface PublicationRequest {
  family: PublicationFamily;
  sourceRef: string;
  sourceVersion: number;
  actorId: string;
  /** The school the caller names for a school family. It confers nothing: the
   * caller's own named-approver grant there is proved before any read. */
  organizationId?: string;
}
/** The request as the service passes it on: the tenant is the signed-in
 * session's own and never a caller's value. `null` sees no school's evidence. */
export interface ScopedPublicationRequest extends PublicationRequest {
  tenantId: string | null;
}
export const PUBLICATION_FAMILIES = [
  'plan_entitlements',
  'entitlement_operation_maps',
  'provider_operation_contracts',
  'lms_video_provider_profiles',
  'exchange_connections',
  'exchange_schema_versions',
  'identifier_mappings',
  'webhook_event_types',
] as const;
export type PublicationFamily = (typeof PUBLICATION_FAMILIES)[number];
/** Their evidence belongs to one school of one tenant; the rest is platform-wide. */
export const SCHOOL_SCOPED_FAMILIES: readonly PublicationFamily[] = [
  'lms_video_provider_profiles',
  'identifier_mappings',
];
export interface PublicationTx {
  $queryRaw<T>(query: Prisma.Sql): Promise<T>;
  $executeRaw(query: Prisma.Sql): Promise<number>;
}
export interface PublicationScope {
  tenantId: string;
  organizationId: string;
}
export interface PublicationEvidence {
  sourceRef: string;
  sourceVersion: number;
  catalogueKey: string;
  publicationVersion: number;
  authorId: string;
  reviewerId: string;
  reviewRef: string;
  provenanceRef: string;
  reason: string;
  reviewedAt: Date;
  effectiveFrom: Date;
  effectiveTo: Date;
  state: 'reviewed' | 'revoked' | 'unknown';
  supersedesId: string | null;
}
export interface PlanProjection {
  family: 'plan_entitlements';
  planTier: string;
  rows: {
    featureKey: string;
    enabled: boolean;
    limit: number | null;
    description: string | null;
  }[];
}
export interface OperationMapProjection {
  family: 'entitlement_operation_maps';
  mapVersion: number;
  entitlementKeys: string[];
  retainedOperations: string[];
  rows: { entitlementKey: string; operationId: string }[];
}
export interface CallbackContractProjection {
  family: 'provider_operation_contracts';
  providerOperation: string;
  contractVersion: number;
  callbackClass: 'payment' | 'communication';
  algorithm: 'hmac-sha256';
  replayWindowSeconds: number;
  payloadMaxBytes: number;
}
export interface VideoEvidenceProjection {
  family: 'lms_video_provider_profiles';
  scope: PublicationScope;
  operation: 'schedule' | 'join' | 'record';
  profileVersion: number;
  providerRef: string | null;
  accountRef: string | null;
  countryCode: string | null;
  agePolicyRef: string | null;
  privacyEvidenceRef: string | null;
  accessibilityEvidenceRef: string | null;
  custodyRef: string | null;
  webhookReconciliationRef: string | null;
  outageRef: string | null;
  residencyRetentionRef: string | null;
  costOwnerRef: string | null;
  killSwitchRef: string | null;
  killSwitchTripped: boolean;
}
export interface ExchangeConnectionProjection {
  family: 'exchange_connections';
  connection: string;
  kind:
    | 'government_exam'
    | 'government_tax'
    | 'accounting_gl'
    | 'lms_lti_scorm'
    | 'identity_registry';
  legalOwner: string;
  /** Reviewed evidence, not a release-admission flag. */
  certificationRef: string;
  schemaAuthorityRef: string;
  correctionContractRef: string;
  disclosureContractRef: string;
  /** feature 74 FR-011: FR-001 evidence references; a missing key keeps the
   * stored connection a candidate. */
  evidence?: Partial<Record<ExchangeEvidenceKey, string>>;
}
export interface ExchangeSchemaProjection {
  family: 'exchange_schema_versions';
  connection: string;
  connectionPublicationId: string;
  version: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  legalOwner: string;
  certificationStatus: 'sandbox' | 'certified';
}
export interface IdentifierProjection {
  family: 'identifier_mappings';
  scope: PublicationScope;
  connection: string;
  internalId: string;
  externalId: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  provenance: string;
  verifiedEvidenceRef: string;
}
export interface WebhookEventProjection {
  family: 'webhook_event_types';
  eventType: string;
  schemaVersion: string;
  payloadContractRef: string;
  allowedFields: string[];
  dataClasses: string[];
  maxPayloadBytes: number;
}
export type CatalogueProjection =
  | PlanProjection
  | OperationMapProjection
  | CallbackContractProjection
  | VideoEvidenceProjection
  | ExchangeConnectionProjection
  | ExchangeSchemaProjection
  | IdentifierProjection
  | WebhookEventProjection;
export interface ReviewedPublication extends PublicationEvidence {
  projection: CatalogueProjection;
}

/** Must resolve immutable, current evidence in the supplied transaction.
 * Commercial projections bind to the platform price list, never plan JSON.
 * A binding must return null for missing, stale, revoked or unreviewed sources.
 */
export interface PublicationSourcePort {
  load(
    tx: PublicationTx,
    request: ScopedPublicationRequest,
  ): Promise<ReviewedPublication | null>;
}
/** `Tx` is the transaction a binding needs; it is always the publication's. */
export interface PublicationReviewPort<
  Tx extends PublicationTx = PublicationTx,
> {
  isPlatformReviewer(
    tx: Tx,
    family: PublicationFamily,
    personId: string,
    reviewRef: string,
  ): Promise<boolean>;
  isInstitutionReviewer(
    tx: Tx,
    schoolOrInstitutionId: string,
    family: PublicationFamily,
    personId: string,
  ): Promise<boolean>;
}
export const PUBLICATION_SOURCE_PORT = Symbol('PUBLICATION_SOURCE_PORT');
export const PUBLICATION_REVIEW_PORT = Symbol('PUBLICATION_REVIEW_PORT');
export class NoPublicationSource implements PublicationSourcePort {
  load(): Promise<null> {
    return Promise.resolve(null);
  }
}
export class NoPublicationReview implements PublicationReviewPort {
  isPlatformReviewer(): Promise<boolean> {
    return Promise.resolve(false);
  }
  isInstitutionReviewer(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
export interface PublicationReceipt {
  id: string;
  family: PublicationFamily;
  catalogue_key: string;
  publication_version: number;
  source_ref: string;
  source_version: number;
  target_ref: string;
}
