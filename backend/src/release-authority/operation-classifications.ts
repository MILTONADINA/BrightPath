import type { OperationCatalogue } from './operation-catalogue';

/**
 * INV-AUTHZ-032 — reviewed semantic metadata for catalogued operations
 * (ADR-007 §3: atomic requirement and acceptance binding, profile scope kind,
 * data class, dependencies).
 *
 * The catalogue is total; this registry is not. An operation without a
 * reviewed classification is `UNCLASSIFIED` and no profile can enable it. The
 * registry is deliberately empty: entries come from LB-05/LB-06 for exactly
 * the operations the first-school profile enables, each with an immutable
 * review receipt (owner decision D6).
 */
export const PROFILE_SCOPE_KINDS = ['PUBLICATION', 'TENANT', 'SCHOOL'] as const;
export type ProfileScopeKind = (typeof PROFILE_SCOPE_KINDS)[number];

export interface OperationClassification {
  readonly scope: ProfileScopeKind;
  readonly requirements: readonly string[];
  readonly acceptance: readonly string[];
  readonly dataClass: string;
  readonly dependencies: readonly string[];
  /** Immutable review/approval receipt reference; null means unreviewed. */
  readonly reviewReceipt: string | null;
}

export const OPERATION_CLASSIFICATIONS: Readonly<
  Record<string, OperationClassification>
> = {};

export function classificationFor(
  classifications: Readonly<Record<string, OperationClassification>>,
  catalogueOperationId: string,
): OperationClassification | undefined {
  return Object.hasOwn(classifications, catalogueOperationId)
    ? classifications[catalogueOperationId]
    : undefined;
}

const REQUIREMENT = /^BP-[A-Z0-9]+(?:-[A-Z0-9]+)*$/;
const DATA_CLASS = /^[A-Z][A-Z0-9_]{2,63}$/;

export function classificationProblems(
  classifications: Readonly<Record<string, OperationClassification>>,
  catalogue: OperationCatalogue,
): string[] {
  const problems: string[] = [];
  for (const [id, classification] of Object.entries(classifications)) {
    const where = `classification ${id}`;
    if (!catalogue.entries.has(id)) {
      problems.push(`${where} names an uncatalogued operation`);
    }
    if (!PROFILE_SCOPE_KINDS.includes(classification.scope)) {
      problems.push(`${where} has an unknown scope kind`);
    }
    for (const field of ['requirements', 'acceptance'] as const) {
      const values = classification[field];
      if (
        values.length === 0 ||
        new Set(values).size !== values.length ||
        values.some((value) => !REQUIREMENT.test(value))
      ) {
        problems.push(`${where} needs unique, well-formed ${field}`);
      }
    }
    if (!DATA_CLASS.test(classification.dataClass)) {
      problems.push(`${where} has a malformed data class`);
    }
    const dependencies = classification.dependencies;
    if (
      new Set(dependencies).size !== dependencies.length ||
      dependencies.some(
        (dependency) => dependency === id || !catalogue.entries.has(dependency),
      )
    ) {
      problems.push(`${where} has a repeated, self or uncatalogued dependency`);
    }
    if (
      classification.reviewReceipt !== null &&
      classification.reviewReceipt.length < 8
    ) {
      problems.push(`${where} has an empty or malformed review receipt`);
    }
  }
  return problems;
}
