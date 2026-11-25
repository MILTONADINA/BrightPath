import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { academicPublicationListACapabilities } from '../auth/role-grants/role-grant-module-adapters';
import {
  BACKEND_ARTIFACT_MEMBER,
  RELEASE_CATALOGUE_ENTRIES,
} from './release-catalogue.entries';
import {
  buildGateIndex,
  decideCatalogueGate,
  type CatalogueGateVerdict,
} from './release-catalogue-gate.helper';
import { evaluateCatalogueTotality } from './release-catalogue-startup.helper';

/**
 * INV-AUTHZ-046 / BP-RELEASE-AC-005: the two compiled routes that had no
 * catalogue entry - the grade draft cohort read and the learner batch options
 * read - are classed against the duty that admits them, so the global operation
 * gate resolves their exact binding instead of answering UNLISTED_BINDING for a
 * grant-holding school administrator. Classing enables nothing: an unrelated
 * admitted set serves neither route, each is served only when its own id is
 * admitted, and an unreadable admission store stays a 503.
 */

const DRAFT_COHORT_BINDING =
  'GET /api/v1/academic-publication/grades/drafts/:assessmentId/cohort';
const DRAFT_COHORT_ID = 'publication.grade.draft.cohort.read';
const BATCH_OPTIONS_BINDING = 'GET /api/v1/enrollments/batches/options';
const BATCH_OPTIONS_ID = 'enrolment.batch.options.read';

const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);

function gate(
  binding: string,
  admitted: ReadonlySet<string> | null,
): CatalogueGateVerdict {
  return decideCatalogueGate({ binding, index, admitted });
}

it('INV-AUTHZ-046 the grade draft cohort read is classed against the draft duty', () => {
  const entry = index.get(DRAFT_COHORT_BINDING);
  expect(entry).toBeDefined();
  expect(entry!.catalogue_operation_id).toBe(DRAFT_COHORT_ID);
  expect(entry!.artifact_member).toBe(BACKEND_ARTIFACT_MEMBER);
  expect(entry!.operation_class).toBe('BUSINESS_HTTP');
  expect(entry!.effect_class).toBe('NONE');
  expect(entry!.idempotency).toBe('NONE');
  expect(entry!.scope_kind).toBe('TENANT_SCHOOL_RESOURCE');
  expect(validateCatalogueEntry(entry!)).toEqual([]);
  // The requirement is the one duty that admits the module operation, derived
  // from the role-grant map so the two halves of one admission cannot drift.
  expect(
    academicPublicationListACapabilities(OPS.GRADE_DRAFT_COHORT_READ),
  ).toEqual(['BP-GRADE-DRAFT-001']);
  expect(entry!.requirement_id).toBe('BP-GRADE-DRAFT-001');
  expect(entry!.acceptance_ids).toContain('BP-GRADE-DRAFT-AC-001');
});

it('INV-AUTHZ-046 the learner batch options read is classed against the batch contract', () => {
  const entry = index.get(BATCH_OPTIONS_BINDING);
  expect(entry).toBeDefined();
  expect(entry!.catalogue_operation_id).toBe(BATCH_OPTIONS_ID);
  expect(entry!.artifact_member).toBe(BACKEND_ARTIFACT_MEMBER);
  expect(entry!.operation_class).toBe('BUSINESS_HTTP');
  expect(entry!.effect_class).toBe('NONE');
  expect(entry!.idempotency).toBe('NONE');
  expect(entry!.scope_kind).toBe('TENANT_SCHOOL_RESOURCE');
  expect(validateCatalogueEntry(entry!)).toEqual([]);
  expect(entry!.requirement_id).toBe('BP-BLUEPRINT-0472-001');
  expect(entry!.acceptance_ids).toEqual(['BP-BLUEPRINT-0472-AC-001']);
});

it.each([
  [DRAFT_COHORT_BINDING, DRAFT_COHORT_ID],
  [BATCH_OPTIONS_BINDING, BATCH_OPTIONS_ID],
] as const)(
  'BP-RELEASE-AC-005 %s is never served without its own manifest admission',
  (binding, id) => {
    expect(gate(binding, new Set())).toMatchObject({
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'NOT_ADMITTED',
      operation_class: 'BUSINESS_HTTP',
    });
    expect(
      gate(
        binding,
        new Set(['finance.settlement.get', 'meta.health.liveness']),
      ),
    ).toMatchObject({ allow: false, reason: 'NOT_ADMITTED' });
    expect(gate(binding, null)).toMatchObject({
      allow: false,
      code: 'RELEASE.AUTHORITY.UNAVAILABLE',
      reason: 'AUTHORITY_UNAVAILABLE',
    });
    // Only its own admitted id serves it, and through the manifest.
    const otherId = id === DRAFT_COHORT_ID ? BATCH_OPTIONS_ID : DRAFT_COHORT_ID;
    expect(gate(binding, new Set([otherId]))).toMatchObject({
      allow: false,
      reason: 'NOT_ADMITTED',
    });
    expect(gate(binding, new Set([id]))).toEqual({
      allow: true,
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      via: 'MANIFEST',
    });
  },
);

it('FR-008 the shipped catalogue is total over the two formerly unmapped bindings', () => {
  const compiled = RELEASE_CATALOGUE_ENTRIES.map((entry) => ({
    binding: entry.binding,
    artifact_member: entry.artifact_member,
  }));
  const report = evaluateCatalogueTotality(
    RELEASE_CATALOGUE_ENTRIES,
    compiled,
    [BACKEND_ARTIFACT_MEMBER],
  );
  expect(report.ok).toBe(true);
  const bindings = new Set(RELEASE_CATALOGUE_ENTRIES.map((e) => e.binding));
  expect(bindings.has(DRAFT_COHORT_BINDING)).toBe(true);
  expect(bindings.has(BATCH_OPTIONS_BINDING)).toBe(true);
});
