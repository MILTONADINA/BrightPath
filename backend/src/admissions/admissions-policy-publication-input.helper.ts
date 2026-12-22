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

interface PublicationBase extends PublicationProvenance {
  organization_id: string;
  base_version: number;
  intent_id: string;
  signoff_ref: string;
  grant_id: string;
}
export type AdmissionPublication = PublicationBase &
  (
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
      }
  );
export interface PublicationActor {
  tenantId: string;
  userId: string;
}

export function publicationConflict(message: string): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
    message,
  );
}

/** Internal command validation; no HTTP route or client contract is exposed. */
export function validatePublication(dto: AdmissionPublication): void {
  const text = (value: unknown, max: number): boolean =>
    typeof value === 'string' && value.trim().length > 0 && value.length <= max;
  const uuid = (value: unknown): boolean =>
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    );
  let valid =
    Object.hasOwn(PUBLICATION_CAPABILITIES, dto.kind) &&
    uuid(dto.organization_id) &&
    uuid(dto.grant_id) &&
    Number.isSafeInteger(dto.base_version) &&
    dto.base_version >= 0 &&
    dto.base_version < 2147483647 &&
    text(dto.intent_id, 120) &&
    text(dto.signoff_ref, 240) &&
    validProvenance(dto);
  if (dto.kind === 'CAPACITY') {
    valid =
      valid &&
      uuid(dto.programme_id) &&
      uuid(dto.period_id) &&
      Number.isInteger(dto.capacity) &&
      dto.capacity >= 0 &&
      dto.capacity <= 100000;
  } else {
    valid = valid && text(dto.deadline_policy_ref, 120);
    if (dto.kind === 'OFFER_TERMS')
      valid = valid && text(dto.terms_version, 60);
    if (dto.kind === 'EVIDENCE_CRITERIA') {
      valid =
        valid &&
        Array.isArray(dto.allowed_evidence_purposes) &&
        dto.allowed_evidence_purposes.length > 0 &&
        dto.allowed_evidence_purposes.length <= 100 &&
        dto.allowed_evidence_purposes.every((p) => text(p, 80)) &&
        new Set(dto.allowed_evidence_purposes).size ===
          dto.allowed_evidence_purposes.length;
    }
  }
  if (!valid)
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'A complete signed publication is required.',
    );
}
