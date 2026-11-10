import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';

/**
 * Policy helpers for BP-ACADEMIC-LEVEL-001 (feature-24 FR-009, FR-012).
 *
 * Pure, persistence-free rules: which institution types and schema variants
 * may be selected, how a level structure is superseded without rewriting the
 * version in force, and which version a historical date resolves to. Every
 * function here is a policy decision; the caller performs the write.
 */

/** Closed vocabulary. FIRST_SCHOOL_PORTAL_V1 section 1 scopes V1 to one school. */
export const LEVEL_INSTITUTION_TYPES = [
  'PRE_PRIMARY',
  'PRIMARY',
  'SECONDARY',
  'TERTIARY',
  'TVET',
] as const;
export type LevelInstitutionType = (typeof LEVEL_INSTITUTION_TYPES)[number];

export interface AdmittedSchemaVariant {
  id: string;
  kind: 'curriculum' | 'calendar' | 'accreditor';
  name: string;
  version: string;
  institution_type: LevelInstitutionType;
  admitted_by_decision: string;
}

/**
 * Production catalogue. Empty on purpose: no schema variant is admitted until
 * the owner's school-policy decision (LB-07-ACADEMIC) names one. Fixtures such
 * as CBC, KCSE, WAEC or a term calendar are never defaults, so with this
 * catalogue every selection answers "unavailable pending its own schema".
 */
export const ADMITTED_SCHEMA_VARIANTS: readonly AdmittedSchemaVariant[] = [];

export const VARIANT_UNAVAILABLE_MESSAGE =
  'This programme type is not available yet.';

/**
 * Resolves the schema variant selected for an institution type. A variant that
 * is unknown, or admitted for a different institution type, is refused with
 * 422 (the variant does not configure this institution).
 */
export function resolveAdmittedSchemaVariant(
  catalogue: readonly AdmittedSchemaVariant[],
  institutionType: LevelInstitutionType,
  variantId: string,
): AdmittedSchemaVariant {
  const variant = catalogue.find(
    (candidate) =>
      candidate.id === variantId &&
      candidate.institution_type === institutionType,
  );
  if (!variant) {
    throw new UnprocessableEntityException(VARIANT_UNAVAILABLE_MESSAGE);
  }
  return variant;
}

export interface LevelStructureVersionRef {
  id: string;
  organization_id: string;
  institution_type: LevelInstitutionType;
  version: number;
  effective_from: string;
  effective_to: string | null;
}

export interface LevelStructureSupersessionPlan {
  next_version: number;
  prior_version_id: string;
  prior_effective_to: string;
  /** Superseded versions are immutable; the caller must not update them in place. */
  prior_version_mutated: false;
  /** Memberships keep their level reference; no reference is rewritten. */
  membership_reference_rewrites: 0;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function assertIsoDate(value: string, field: string): string {
  const parsed = ISO_DATE.test(value) ? new Date(`${value}T00:00:00Z`) : null;
  if (
    !parsed ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  ) {
    throw new UnprocessableEntityException(`${field} must be a valid date`);
  }
  return value;
}

/**
 * Plans a supersession of the open-ended version in force. The school's own
 * leaf must own the current version: another school's structure is answered
 * with the same not-found as an absent one (no existence signal).
 */
export function planLevelStructureSupersession(input: {
  current: LevelStructureVersionRef;
  actorOrganizationId: string;
  effectiveFrom: string;
}): LevelStructureSupersessionPlan {
  if (input.current.organization_id !== input.actorOrganizationId) {
    throw new NotFoundException('Level structure not found');
  }
  if (input.current.effective_to !== null) {
    throw new ConflictException(
      'Level structure version is already superseded',
    );
  }
  const effectiveFrom = assertIsoDate(input.effectiveFrom, 'effective_from');
  if (effectiveFrom <= input.current.effective_from) {
    throw new ConflictException(
      'A new level structure must take effect after the version in force',
    );
  }
  return {
    next_version: input.current.version + 1,
    prior_version_id: input.current.id,
    prior_effective_to: effectiveFrom,
    prior_version_mutated: false,
    membership_reference_rewrites: 0,
  };
}

/**
 * Returns the version in force on a date. Historical labels resolve through
 * this function, so a superseded structure keeps answering for its own period.
 */
export function resolveLevelVersionInForce(
  versions: readonly LevelStructureVersionRef[],
  onDate: string,
  actorOrganizationId: string,
): LevelStructureVersionRef {
  const day = assertIsoDate(onDate, 'date');
  const match = versions.find(
    (version) =>
      version.organization_id === actorOrganizationId &&
      version.effective_from <= day &&
      (version.effective_to === null || day < version.effective_to),
  );
  if (!match) throw new NotFoundException('Level structure not found');
  return match;
}

/** Level codes are unique within one structure after normalisation. */
export function assertLevelCodesUnique(codes: readonly string[]): void {
  const seen = new Set<string>();
  for (const code of codes) {
    const key = code.normalize('NFC').trim().toUpperCase();
    if (seen.has(key)) {
      throw new ConflictException('Level code is duplicated in this structure');
    }
    seen.add(key);
  }
}
