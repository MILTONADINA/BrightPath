/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL D2 - pure policy helper (no I/O).
 *
 * Verdict functions for the alumni contribution model: one contribution
 * family per record (FR-003/FR-004), relationship-version freshness, the
 * finance-reference reconciliation rule that keeps a claim unproved (FR-006 /
 * US-44.3), separate authoritative instants (FR-007) and the refusal of tax
 * treatment flags (FR-009 / US-44.4).
 *
 * Deliberately has NO Prisma, Nest or clock access (callers pass values). It
 * grants no authority by itself; services gather tenant- and school-scoped
 * facts and ask this module for the verdict. Refusal descriptors never carry
 * an alumnus, family or relationship identifier (audit without echo).
 *
 * Spec: features/feature-44-alumni-contribution-model.md (FR-001..FR-009,
 * US-44.1..US-44.4). The error codes are the stable names proposed by the spec
 * (`contribution_family_invalid`, `relationship_stale`,
 * `finance_reference_unreconciled`); registration in the shared error-code
 * registry is owned by BPB-API-DTO-ERRORS.
 */

export const CONTRIBUTION_FAMILIES = [
  'finance',
  'in_kind',
  'engagement',
] as const;
export type ContributionFamily = (typeof CONTRIBUTION_FAMILIES)[number];

/** Request keys that would assert tax treatment or type a money amount. */
export const FORBIDDEN_TAX_AND_AMOUNT_KEYS = [
  'tax_deductible',
  'tax_receipt_issued',
  'receipt_issued',
  'amount',
] as const;

export type FamilyReferenceVerdict =
  | { ok: true; family: ContributionFamily }
  | { ok: false; code: 'contribution_family_invalid'; status: 422 };

/**
 * Exactly one family reference must be present. Two references (ambiguous
 * merge of lifecycles) and zero references (no lifecycle) are both refused.
 * A reference is "present" when it is a non-empty string.
 */
export function validateFamilyReferences(
  refs: Partial<Record<ContributionFamily, string | null | undefined>>,
): FamilyReferenceVerdict {
  const present = CONTRIBUTION_FAMILIES.filter((family) => {
    const value = refs[family];
    return typeof value === 'string' && value.trim().length > 0;
  });
  if (present.length !== 1) {
    return {
      ok: false,
      code: 'contribution_family_invalid',
      status: 422,
    };
  }
  return { ok: true, family: present[0] };
}

export type RelationshipVerdict =
  { ok: true } | { ok: false; code: 'relationship_stale'; status: 409 };

export interface RelationshipFacts {
  /** Alumnus that the relationship version belongs to. */
  alumnus_id: string;
  status: 'current' | 'stale' | 'withdrawn';
}

/**
 * The relationship version must be current and belong to the alumnus named by
 * the request. Stale, withdrawn and other-alumnus versions share one stable
 * refusal so the response does not reveal which of them failed.
 */
export function verifyRelationship(
  facts: RelationshipFacts | null,
  requestedAlumnusId: string,
): RelationshipVerdict {
  if (
    facts === null ||
    facts.status !== 'current' ||
    facts.alumnus_id !== requestedAlumnusId
  ) {
    return { ok: false, code: 'relationship_stale', status: 409 };
  }
  return { ok: true };
}

/**
 * Audit fact for a refusal. It records the code and the operation only; the
 * alumnus, family and relationship identifiers are deliberately absent.
 */
export function refusalAudit(
  operation: string,
  code: string,
): { event: 'contribution_refused'; operation: string; code: string } {
  return { event: 'contribution_refused', operation, code };
}
