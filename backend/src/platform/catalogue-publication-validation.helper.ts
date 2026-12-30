import { HttpException, Logger } from '@nestjs/common';
import { EXCHANGE_EVIDENCE_KEYS } from '../common/graph-provider-data-exchange-policy-helper';
import { Prisma } from '@prisma/client';
import type {
  CatalogueProjection,
  PublicationRequest,
  ReviewedPublication,
} from './catalogue-publication.types';
import { PUBLICATION_FAMILIES } from './catalogue-publication.types';

const REFUSAL_MESSAGES: Readonly<Record<string, string>> = {
  CATALOGUE_NAMED_APPROVER_REQUIRED:
    'Not available until the institution invites and names a different approver for this family.',
  CATALOGUE_ACTOR_MISMATCH: 'You can act only as the signed-in person.',
  CATALOGUE_INTERNAL_RECORD_REQUIRED:
    'The mapping must name a student or staff record of this school.',
  CATALOGUE_PROJECTION_CONFLICT:
    'The publication conflicts with records already stored.',
  CATALOGUE_END_DAY_REQUIRED:
    'Give the last day the published mapping applies.',
  CATALOGUE_END_DAY_INVALID:
    'The last day must fall inside the period already stored.',
};

export function refusePublication(code: string): never {
  new Logger('CataloguePublication').warn(code);
  throw new HttpException(
    {
      code,
      message:
        REFUSAL_MESSAGES[code] ??
        'Publication is not available until current independent source review is recorded.',
      action:
        code === 'CATALOGUE_NAMED_APPROVER_REQUIRED'
          ? 'invite_named_approver'
          : null,
    },
    409,
  );
}
const field = (value: unknown, name: string): unknown =>
  typeof value === 'object' && value !== null
    ? Reflect.get(value, name)
    : undefined;

/** A write that breaks a database constraint (SQLSTATE class 23, as Prisma 7's
 * driver adapter reports it for a raw query) refuses with a stable code. Every
 * other failure stays the failure it was. */
export function refuseConstraintViolation(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2010'
  ) {
    const cause = field(field(error.meta, 'driverAdapterError'), 'cause');
    if (String(field(cause, 'originalCode')).startsWith('23'))
      refusePublication('CATALOGUE_PROJECTION_CONFLICT');
  }
  throw error;
}
function requireValue(condition: boolean): void {
  if (!condition) refusePublication('CATALOGUE_PUBLICATION_INVALID');
}
export function catalogueIdentity(p: CatalogueProjection): string {
  switch (p.family) {
    case 'plan_entitlements':
      return p.planTier;
    case 'entitlement_operation_maps':
      return 'entitlement-map';
    case 'provider_operation_contracts':
      return p.providerOperation;
    case 'lms_video_provider_profiles':
      return p.operation;
    case 'exchange_connections':
      return p.connection;
    case 'exchange_schema_versions':
      return p.connection;
    case 'identifier_mappings':
      return `${p.connection}:${p.internalId}`;
    case 'webhook_event_types':
      return p.eventType;
  }
}
export function publicationScope(p: CatalogueProjection) {
  return 'scope' in p ? p.scope : null;
}
export function scopeKeyOf(p: CatalogueProjection): string {
  const scope = publicationScope(p);
  return scope ? `${scope.tenantId}:${scope.organizationId}` : 'platform';
}
const text = (s: string) => typeof s === 'string' && s.trim().length > 0;
const positive = (n: number) => Number.isSafeInteger(n) && n > 0;
const uuid = (s: string) =>
  typeof s === 'string' &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
function validDay(s: string): boolean {
  const d = new Date(s);
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(d.getTime()) &&
    d.toISOString().slice(0, 10) === s
  );
}
export function validatePublicationRequest(r: PublicationRequest): void {
  requireValue(
    PUBLICATION_FAMILIES.includes(r.family) &&
      text(r.sourceRef) &&
      positive(r.sourceVersion) &&
      uuid(r.actorId),
  );
}
export function validatePublication(
  r: PublicationRequest,
  s: ReviewedPublication,
  now: Date,
): void {
  if (
    s.sourceRef !== r.sourceRef ||
    s.sourceVersion !== r.sourceVersion ||
    s.projection.family !== r.family
  )
    refusePublication('CATALOGUE_SOURCE_BINDING_MISMATCH');
  if (
    s.state !== 'reviewed' ||
    !(s.reviewedAt <= now) ||
    !(s.effectiveFrom <= now) ||
    !(now < s.effectiveTo)
  )
    refusePublication('CATALOGUE_SOURCE_UNAVAILABLE');
  if (s.authorId !== r.actorId || s.authorId === s.reviewerId)
    refusePublication('CATALOGUE_SEPARATION_REQUIRED');
  requireValue(
    uuid(s.authorId) &&
      uuid(s.reviewerId) &&
      positive(s.publicationVersion) &&
      text(s.reviewRef) &&
      text(s.provenanceRef) &&
      text(s.reason) &&
      s.catalogueKey === catalogueIdentity(s.projection),
  );
  validateCatalogueProjection(s);
}
export function validateCatalogueProjection(
  s: Pick<ReviewedPublication, 'projection' | 'publicationVersion'>,
): void {
  requireValue(positive(s.publicationVersion));
  const scope = publicationScope(s.projection);
  if (scope) requireValue(uuid(scope.tenantId) && uuid(scope.organizationId));
  const p = s.projection;
  switch (p.family) {
    case 'plan_entitlements':
      requireValue(
        text(p.planTier) &&
          p.rows.length > 0 &&
          p.rows.length <= 1000 &&
          new Set(p.rows.map((x) => x.featureKey)).size === p.rows.length &&
          p.rows.every(
            (x) =>
              text(x.featureKey) &&
              typeof x.enabled === 'boolean' &&
              (x.limit === null ||
                (Number.isSafeInteger(x.limit) && x.limit >= 0)),
          ),
      );
      break;
    case 'entitlement_operation_maps': {
      const keys = new Set(p.entitlementKeys);
      requireValue(
        p.mapVersion === s.publicationVersion &&
          p.rows.length > 0 &&
          p.rows.length <= 1000 &&
          keys.size > 0 &&
          keys.size === p.entitlementKeys.length &&
          new Set(p.rows.map((x) => `${x.entitlementKey}:${x.operationId}`))
            .size === p.rows.length &&
          p.entitlementKeys.every((k) =>
            p.rows.some((x) => x.entitlementKey === k),
          ) &&
          p.rows.every(
            (x) =>
              keys.has(x.entitlementKey) &&
              /^[a-z0-9][a-z0-9._-]{0,99}$/.test(x.entitlementKey) &&
              /^[A-Z][A-Z0-9_]{1,127}$/.test(x.operationId) &&
              !p.retainedOperations.includes(x.operationId),
          ),
      );
      break;
    }
    case 'provider_operation_contracts':
      requireValue(
        text(p.providerOperation) &&
          p.contractVersion === s.publicationVersion &&
          ['payment', 'communication'].includes(p.callbackClass) &&
          p.algorithm === 'hmac-sha256' &&
          positive(p.replayWindowSeconds) &&
          positive(p.payloadMaxBytes),
      );
      break;
    case 'lms_video_provider_profiles': {
      const refs = [
        p.providerRef,
        p.accountRef,
        p.agePolicyRef,
        p.privacyEvidenceRef,
        p.accessibilityEvidenceRef,
        p.custodyRef,
        p.webhookReconciliationRef,
        p.outageRef,
        p.residencyRetentionRef,
        p.costOwnerRef,
        p.killSwitchRef,
      ];
      requireValue(
        ['schedule', 'join', 'record'].includes(p.operation) &&
          p.profileVersion === s.publicationVersion &&
          typeof p.killSwitchTripped === 'boolean' &&
          (p.countryCode === null || /^[A-Z]{2}$/.test(p.countryCode)) &&
          refs.every(
            (v) =>
              v === null || (text(v) && v.length <= 128 && !v.includes('://')),
          ),
      );
      break;
    }
    case 'exchange_connections':
      requireValue(
        /^[a-z0-9][a-z0-9-]{1,62}$/.test(p.connection) &&
          [
            'government_exam',
            'government_tax',
            'accounting_gl',
            'lms_lti_scorm',
            'identity_registry',
          ].includes(p.kind) &&
          [
            p.legalOwner,
            p.certificationRef,
            p.schemaAuthorityRef,
            p.correctionContractRef,
            p.disclosureContractRef,
          ].every(text) &&
          Object.entries(p.evidence ?? {}).every(
            ([key, ref]) =>
              (EXCHANGE_EVIDENCE_KEYS as readonly string[]).includes(key) &&
              text(ref),
          ),
      );
      break;
    case 'exchange_schema_versions':
      requireValue(
        uuid(p.connectionPublicationId) &&
          text(p.version) &&
          text(p.legalOwner) &&
          ['sandbox', 'certified'].includes(p.certificationStatus) &&
          validDay(p.effectiveFrom) &&
          (p.effectiveTo === null ||
            (validDay(p.effectiveTo) && p.effectiveTo >= p.effectiveFrom)),
      );
      break;
    case 'identifier_mappings':
      requireValue(
        uuid(p.internalId) &&
          text(p.externalId) &&
          text(p.provenance) &&
          text(p.verifiedEvidenceRef) &&
          validDay(p.effectiveFrom) &&
          (p.effectiveTo === null ||
            (validDay(p.effectiveTo) && p.effectiveTo >= p.effectiveFrom)),
      );
      break;
    case 'webhook_event_types':
      requireValue(
        text(p.eventType) &&
          text(p.schemaVersion) &&
          text(p.payloadContractRef) &&
          p.allowedFields.length > 0 &&
          p.allowedFields.every(text) &&
          p.dataClasses.length > 0 &&
          p.dataClasses.every(text) &&
          positive(p.maxPayloadBytes),
      );
      break;
  }
}
