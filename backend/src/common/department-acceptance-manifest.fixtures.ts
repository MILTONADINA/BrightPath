/**
 * BPA-DEPARTMENT-ACCEPTANCE D3/D4 - the departments module as one exemplar
 * DepartmentAtomicRow, with an evidence manifest mapping existing test titles
 * to acceptance categories (features/feature-12-department-acceptance.md).
 *
 * Test-only. The identities below are FIXTURE identities standing in for the
 * commit/receipt identities FR-005 requires; the real values come from the
 * D3/D4 change receipts, which the CI wrapper (open item C5) will supply.
 * A manifest entry's current digest is null when its title no longer exists
 * in the named spec file, so a deleted or renamed test reverts its category
 * to pending (stale evidence).
 *
 * Lives in backend/src/common/ beside the validator; the manifest titles are
 * read from the departments module's spec files in ../departments/.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import type {
  ApplicabilityRow,
  DepartmentAdverseCategory,
  DepartmentAtomicRow,
  EvidenceItem,
} from './graph-department-acceptance-policy-helper';

const DEPARTMENTS_SPEC_DIR = join(__dirname, '..', 'departments');

export const DEPARTMENT_EXEMPLAR_OPERATION = 'backend:POST /api/v1/departments';
export const DEPARTMENT_EXEMPLAR_REQUIREMENT = 'BP-BLUEPRINT-0171-001';
export const DEPARTMENT_EXEMPLAR_AC = 'BP-BLUEPRINT-0171-AC-001';
const FIXTURE_IMPLEMENTER = 'fixture-identity:departments-implementer';
const FIXTURE_REVIEWER = 'fixture-identity:independent-reviewer';

export const DEPARTMENT_EXEMPLAR_ROW: DepartmentAtomicRow = {
  requirement_id: DEPARTMENT_EXEMPLAR_REQUIREMENT,
  catalogue_operation_id: DEPARTMENT_EXEMPLAR_OPERATION,
  acceptance_ids: [DEPARTMENT_EXEMPLAR_AC],
  implementation_authors: [FIXTURE_IMPLEMENTER],
  target_profile: null,
};

/**
 * The register cells of BP-BLUEPRINT-0171-001 as committed in
 * docs/product/PRODUCT_REQUIREMENT_REGISTER.csv: 013 APPLIES, 001..012 PENDING.
 */
export const DEPARTMENT_EXEMPLAR_REGISTER: readonly ApplicabilityRow[] =
  Array.from({ length: 13 }, (_, i) => {
    const criterion = `BP_GLOBAL_AC_${String(i + 1).padStart(3, '0')}`;
    return {
      requirement_id: DEPARTMENT_EXEMPLAR_REQUIREMENT,
      criterion,
      decision: criterion === 'BP_GLOBAL_AC_013' ? 'APPLIES' : 'PENDING',
      receipt_ref: null,
    } as const;
  });

/** Same row with every global cell decided, to isolate evidence verdicts. */
export const DEPARTMENT_DECIDED_REGISTER: readonly ApplicabilityRow[] =
  DEPARTMENT_EXEMPLAR_REGISTER.map((c) => ({
    ...c,
    decision: 'APPLIES' as const,
  }));

export interface DepartmentManifestEntry {
  readonly file:
    'departments.service.spec.ts' | 'departments.controller.spec.ts';
  readonly title: string;
  readonly category: DepartmentAdverseCategory | 'success_path';
  readonly asserted_outcome: 'ALLOWED' | 'DENIED';
}

/** Legacy service-level tests that are adverse seeds (spec Assumptions). */
export const DEPARTMENT_SERVICE_LEGACY_MANIFEST: readonly DepartmentManifestEntry[] =
  [
    {
      file: 'departments.service.spec.ts',
      title: 'should create a department scoped to tenant',
      category: 'success_path',
      asserted_outcome: 'ALLOWED',
    },
    {
      file: 'departments.service.spec.ts',
      title: 'R15-02: rejects a cross-tenant school_id and does not write',
      category: 'wrong_tenant',
      asserted_outcome: 'DENIED',
    },
    {
      file: 'departments.service.spec.ts',
      title:
        'R15-02: rejects a cross-tenant head_of_department_id and does not write',
      category: 'wrong_resource_or_relationship',
      asserted_outcome: 'DENIED',
    },
    {
      file: 'departments.service.spec.ts',
      title:
        'PII clamp: staff projection is a narrow select with no financial/identity columns',
      category: 'sensitive_field_disclosure',
      asserted_outcome: 'ALLOWED',
    },
    {
      file: 'departments.service.spec.ts',
      title:
        'blocks the delete with 409 when an active staff membership exists (R11-07)',
      category: 'retention_or_deletion',
      asserted_outcome: 'DENIED',
    },
  ];

/** Controller-level cases added by D4 (departments.controller.spec.ts). */
export const DEPARTMENT_CONTROLLER_MANIFEST: readonly DepartmentManifestEntry[] =
  [
    {
      file: 'departments.controller.spec.ts',
      title: 'wrong tenant and unknown id answer the same 404 body',
      category: 'wrong_tenant',
      asserted_outcome: 'DENIED',
    },
    {
      file: 'departments.controller.spec.ts',
      title:
        'role-title confusion: a head-of-department title cannot create or delete',
      category: 'role_title_confusion',
      asserted_outcome: 'DENIED',
    },
  ];

const sourceCache = new Map<string, string>();
function specSource(file: string): string {
  if (!sourceCache.has(file)) {
    sourceCache.set(
      file,
      readFileSync(join(DEPARTMENTS_SPEC_DIR, file), 'utf8'),
    );
  }
  return sourceCache.get(file)!;
}

/** Turn manifest entries into validator evidence for the exemplar row. */
export function manifestEvidence(
  entries: readonly DepartmentManifestEntry[],
  author: string = FIXTURE_REVIEWER,
): EvidenceItem[] {
  return entries.map((entry) => {
    const digest = `title:${entry.file}::${entry.title}`;
    return {
      category: entry.category,
      success_or_adverse:
        entry.category === 'success_path' ? 'SUCCESS_PATH' : 'ADVERSE',
      asserted_outcome: entry.asserted_outcome,
      test_anchor: `JEST-CASE backend/src/departments/${entry.file}::${entry.title}`,
      reviewed_digest: digest,
      current_digest: specSource(entry.file).includes(entry.title)
        ? digest
        : null,
      author,
      author_authority: 'ACTIVE',
      catalogue_operation_ids: [DEPARTMENT_EXEMPLAR_OPERATION],
      acceptance_ids: [DEPARTMENT_EXEMPLAR_AC],
    };
  });
}
