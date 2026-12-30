import type { ApproverFamily } from '../approver-grants/approver-families';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  PublicationProvenance,
  validProvenance,
} from './admissions-publication-provenance.helper';

export const PUBLICATION_CAPABILITIES = {
  EVIDENCE_CRITERIA: 'admissions.evidence_criteria_publish',
  OFFER_TERMS: 'admissions.offer_terms_publish',
  EXPIRY: 'admissions.expiry_policy_publish',
  CAPACITY: 'admissions.capacity_publish',
} as const;
export type PublicationKind = keyof typeof PUBLICATION_CAPABILITIES;

/** Approver-grant family that may publish each kind (feature 04 FR-022). */
export const PUBLICATION_FAMILIES: Readonly<
  Record<PublicationKind, ApproverFamily>
> = {
  EVIDENCE_CRITERIA: 'admissions.evidence_criteria',
  OFFER_TERMS: 'admissions.offer_terms',
  EXPIRY: 'admissions.expiry',
  CAPACITY: 'admissions.capacity',
};

/** The policy values themselves: what an author writes and an approver publishes. */
export type PolicyValues =
  | {
      kind: 'EVIDENCE_CRITERIA';
      allowed_evidence_purposes: string[];
      deadline_policy_ref: string;
    }
  | {
      kind: 'OFFER_TERMS';
      terms_version: string;
      deadline_policy_ref: string;
    }
  | { kind: 'EXPIRY'; deadline_policy_ref: string }
  | {
      kind: 'CAPACITY';
      programme_id: string;
      period_id: string;
      capacity: number;
    };

interface PublicationBase extends PublicationProvenance {
  organization_id: string;
  base_version: number;
  intent_id: string;
  signoff_ref: string;
  grant_id: string;
}
export type AdmissionPublication = PublicationBase & PolicyValues;
export type AdmissionPolicyAuthorship = PolicyValues & {
  organization_id: string;
  intent_id: string;
};
export interface PublicationActor {
  tenantId: string;
  userId: string;
}

/**
 * Canonical values as the record's typed columns, the form the database guard
 * reads from a version row (uuids lower-cased as PostgreSQL prints them, the
 * evidence purposes sorted because they are a set). Every column is named, null
 * or empty where the kind has no such value: recorded authorship is matched on
 * exactly this, so an approver cannot change a value and keep the author.
 */
export function policyColumns(values: PolicyValues) {
  const none = {
    deadline_policy_ref: null,
    terms_version: null,
    allowed_evidence_purposes: [] as string[],
    programme_id: null,
    period_id: null,
    capacity: null,
  };
  if (values.kind === 'CAPACITY')
    return {
      ...none,
      programme_id: values.programme_id.toLowerCase(),
      period_id: values.period_id.toLowerCase(),
      capacity: values.capacity,
    };
  const deadline = {
    ...none,
    deadline_policy_ref: values.deadline_policy_ref,
  };
  if (values.kind === 'EXPIRY') return deadline;
  if (values.kind === 'OFFER_TERMS')
    return { ...deadline, terms_version: values.terms_version };
  return {
    ...deadline,
    allowed_evidence_purposes: [...values.allowed_evidence_purposes].sort(),
  };
}

export function publicationConflict(message: string): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
    message,
  );
}

const text = (value: unknown, max: number): boolean =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const uuid = (value: unknown): boolean =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

function validValues(dto: AdmissionPolicyAuthorship): boolean {
  if (
    !Object.hasOwn(PUBLICATION_CAPABILITIES, dto.kind) ||
    !uuid(dto.organization_id) ||
    !text(dto.intent_id, 120)
  )
    return false;
  if (dto.kind === 'CAPACITY')
    return (
      uuid(dto.programme_id) &&
      uuid(dto.period_id) &&
      Number.isInteger(dto.capacity) &&
      dto.capacity >= 0 &&
      dto.capacity <= 100000
    );
  if (!text(dto.deadline_policy_ref, 120)) return false;
  if (dto.kind === 'OFFER_TERMS') return text(dto.terms_version, 60);
  if (dto.kind === 'EVIDENCE_CRITERIA')
    return (
      Array.isArray(dto.allowed_evidence_purposes) &&
      dto.allowed_evidence_purposes.length > 0 &&
      dto.allowed_evidence_purposes.length <= 100 &&
      dto.allowed_evidence_purposes.every((p) => text(p, 80)) &&
      new Set(dto.allowed_evidence_purposes).size ===
        dto.allowed_evidence_purposes.length
    );
  return true;
}

function refuseIncomplete(message: string): never {
  throw new DomainException(ErrorCode.VALIDATION_FIELD_INVALID, message);
}

/** Internal command validation; no HTTP route or client contract is exposed. */
export function validatePublication(dto: AdmissionPublication): void {
  const valid =
    validValues(dto) &&
    uuid(dto.grant_id) &&
    Number.isSafeInteger(dto.base_version) &&
    dto.base_version >= 0 &&
    dto.base_version < 2147483647 &&
    text(dto.signoff_ref, 240) &&
    validProvenance(dto);
  if (!valid) refuseIncomplete('A complete signed publication is required.');
}

export function validateAuthorship(dto: AdmissionPolicyAuthorship): void {
  if (!validValues(dto))
    refuseIncomplete('Complete policy values are required.');
}
