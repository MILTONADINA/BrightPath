import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertNonresponseNotOutcome } from './alumni-employment-report.helper';

/**
 * FR-010 / US-49.5. Each regulator schema is versioned and bound to exactly
 * one regulator, its minimum lawful dataset and its submission authority.
 *
 * No regulator schema is approved: NITA is a Kenya-specific candidate named
 * in the Blueprint, and the dataset, authority and receipts are facts the
 * competent owner supplies (spec Assumptions, LB-04-FACTS). The registry is
 * therefore empty and every submission is refused until an approved schema
 * is added here from the owner's record.
 */
export interface RegulatorSchema {
  regulator: string;
  version: string;
  current: boolean;
  minimum_dataset: readonly string[];
  authority_ref: string;
}

export const APPROVED_REGULATOR_SCHEMAS: readonly RegulatorSchema[] =
  Object.freeze([]);

export interface RegulatorSubmissionInput {
  regulator: string;
  /** The regulator the dataset was formatted for (e.g. a NITA-shaped file). */
  schema_regulator: string;
  schema_version: string;
  authority_ref: string;
  dataset_fields: readonly string[];
  category_mapping?: Readonly<Record<string, string>>;
}

export type RegulatorRejection =
  | 'SCHEMA_REGULATOR_MISMATCH'
  | 'SCHEMA_NOT_APPROVED'
  | 'SCHEMA_VERSION_NOT_CURRENT'
  | 'AUTHORITY_MISMATCH'
  | 'FIELDS_OUTSIDE_MINIMUM_DATASET';

export function regulatorRejections(
  input: RegulatorSubmissionInput,
  registry: readonly RegulatorSchema[] = APPROVED_REGULATOR_SCHEMAS,
): RegulatorRejection[] {
  const reasons: RegulatorRejection[] = [];
  if (input.schema_regulator !== input.regulator) {
    reasons.push('SCHEMA_REGULATOR_MISMATCH');
  }
  const schema = registry.find(
    (s) =>
      s.regulator === input.regulator && s.version === input.schema_version,
  );
  if (!schema) {
    reasons.push('SCHEMA_NOT_APPROVED');
    return reasons;
  }
  if (!schema.current) reasons.push('SCHEMA_VERSION_NOT_CURRENT');
  if (schema.authority_ref !== input.authority_ref)
    reasons.push('AUTHORITY_MISMATCH');
  if (input.dataset_fields.some((f) => !schema.minimum_dataset.includes(f))) {
    reasons.push('FIELDS_OUTSIDE_MINIMUM_DATASET');
  }
  return reasons;
}

/** Throws the typed rejection; nonresponse-as-unemployment is checked first. */
export function assertRegulatorSubmissionValid(
  input: RegulatorSubmissionInput,
  registry: readonly RegulatorSchema[] = APPROVED_REGULATOR_SCHEMAS,
): void {
  assertNonresponseNotOutcome(input.category_mapping);
  const reasons = regulatorRejections(input, registry);
  if (reasons.length > 0) {
    throw new DomainException(
      ErrorCode.ALUMNI_REGULATOR_SCHEMA_MISMATCH,
      'The submission does not match an approved, current schema for that regulator.',
      { reasons },
    );
  }
}
