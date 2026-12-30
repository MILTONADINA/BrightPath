import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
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

/**
 * INV-AUTHZ-046 / BP-RELEASE-AC-005: the two list A grade staff read-backs are
 * listed in the release operation catalogue against the duty that produces what
 * they return, so the global operation gate resolves their exact compiled
 * binding instead of answering UNLISTED_BINDING (class UNMAPPED) for a
 * grant-holding school administrator. Listing enables nothing: each binding is
 * served only when the active manifest publishes its operation id, an unrelated
 * published operation admits neither, and a neighbouring read that is not
 * listed stays unmapped.
 */

const PUBLISHED_BINDING = 'GET /api/v1/academic-publication/grades/published';
const HISTORY_BINDING =
  'GET /api/v1/academic-publication/grades/history/:learnerId';

/** The ids a signed profile publishes for these two reads (dotted release ids). */
const PUBLISHED_OPERATION_ID = 'publication.grade.published.read';
const HISTORY_OPERATION_ID = 'publication.grade.history.read';

const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);

function entryOf(binding: string): CatalogueEntry {
  const entry = index.get(binding);
  expect(entry).toBeDefined();
  return entry!;
}

function gate(
  binding: string,
  admitted: ReadonlySet<string> | null,
): CatalogueGateVerdict {
  return decideCatalogueGate({ binding, index, admitted });
}

describe('list A grade staff read-backs in the release operation catalogue', () => {
  it('INV-AUTHZ-046: the published read-back is listed against the publish duty', () => {
    const entry = entryOf(PUBLISHED_BINDING);
    expect(entry.catalogue_operation_id).toBe(PUBLISHED_OPERATION_ID);
    expect(entry.artifact_member).toBe(BACKEND_ARTIFACT_MEMBER);
    expect(entry.operation_class).toBe('BUSINESS_HTTP');
    expect(entry.effect_class).toBe('NONE');
    expect(entry.idempotency).toBe('NONE');
    expect(entry.scope_kind).toBe('TENANT_SCHOOL_RESOURCE');
    expect(validateCatalogueEntry(entry)).toEqual([]);
    // The row is listed against the publish duty; feature 01 FR-023 lets the
    // corrector and the withdrawer read it too (role-grant map, pinned here).
    expect(
      academicPublicationListACapabilities(OPS.GRADE_PUBLISHED_READ),
    ).toEqual([
      'BP-GRADE-PUBLISH-001',
      'BP-GRADE-CORRECT-001',
      'BP-GRADE-WITHDRAW-001',
    ]);
    expect(entry.requirement_id).toBe('BP-GRADE-PUBLISH-001');
    expect(entry.acceptance_ids).toContain('BP-GRADE-PUBLISH-AC-001');
  });

  it('INV-AUTHZ-046: the history read-back is listed against the duties that append versions', () => {
    const entry = entryOf(HISTORY_BINDING);
    expect(entry.catalogue_operation_id).toBe(HISTORY_OPERATION_ID);
    expect(entry.artifact_member).toBe(BACKEND_ARTIFACT_MEMBER);
    expect(entry.operation_class).toBe('BUSINESS_HTTP');
    expect(entry.effect_class).toBe('NONE');
    expect(entry.scope_kind).toBe('TENANT_SCHOOL_RESOURCE');
    expect(validateCatalogueEntry(entry)).toEqual([]);
    const duties = academicPublicationListACapabilities(OPS.GRADE_HISTORY_READ);
    expect([...duties].sort()).toEqual([
      'BP-GRADE-APPROVE-001',
      'BP-GRADE-CORRECT-001',
      'BP-GRADE-WITHDRAW-001',
    ]);
    // A draft grant reads its own cohort, never the history of a version.
    expect(duties).not.toContain('BP-GRADE-DRAFT-001');
    expect(duties).toContain(entry.requirement_id);
    expect(entry.requirement_id).toBe('BP-GRADE-APPROVE-001');
    expect(entry.acceptance_ids).toContain('BP-GRADE-APPROVE-AC-001');
  });

  it('INV-AUTHZ-046: a profile that publishes the operation admits its exact binding', () => {
    expect(gate(PUBLISHED_BINDING, new Set([PUBLISHED_OPERATION_ID]))).toEqual({
      allow: true,
      catalogue_operation_id: PUBLISHED_OPERATION_ID,
      operation_class: 'BUSINESS_HTTP',
      via: 'MANIFEST',
    });
    expect(gate(HISTORY_BINDING, new Set([HISTORY_OPERATION_ID]))).toEqual({
      allow: true,
      catalogue_operation_id: HISTORY_OPERATION_ID,
      operation_class: 'BUSINESS_HTTP',
      via: 'MANIFEST',
    });
    expect(
      gate(
        PUBLISHED_BINDING,
        new Set([PUBLISHED_OPERATION_ID, HISTORY_OPERATION_ID]),
      ),
    ).toMatchObject({ allow: true, via: 'MANIFEST' });
  });

  it('INV-AUTHZ-046: an unrelated published operation admits neither read-back', () => {
    const unrelated = new Set([
      'finance.settlement.get',
      'meta.health.liveness',
      OPS.GRADE_DRAFT_SAVE,
      OPS.GRADE_REVIEW_QUEUE_READ,
    ]);
    for (const binding of [PUBLISHED_BINDING, HISTORY_BINDING]) {
      expect(gate(binding, unrelated)).toMatchObject({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        reason: 'NOT_ADMITTED',
        operation_class: 'BUSINESS_HTTP',
      });
    }
    // Each read is admitted by its own operation only.
    expect(
      gate(PUBLISHED_BINDING, new Set([HISTORY_OPERATION_ID])),
    ).toMatchObject({ allow: false, reason: 'NOT_ADMITTED' });
    expect(
      gate(HISTORY_BINDING, new Set([PUBLISHED_OPERATION_ID])),
    ).toMatchObject({ allow: false, reason: 'NOT_ADMITTED' });
  });

  it('BP-RELEASE-AC-005: a neighbouring grade read that is not listed stays UNLISTED_BINDING', () => {
    // The review queue is served by the same controller and has its own
    // listing (FR-021-AC-005); it inherits nothing from the two reads above.
    const queue = 'GET /api/v1/academic-publication/grades/review-queue';
    expect(
      gate(queue, new Set([PUBLISHED_OPERATION_ID, HISTORY_OPERATION_ID])),
    ).toMatchObject({ allow: false, reason: 'NOT_ADMITTED' });
    const neighbour = 'GET /api/v1/academic-publication/grades/appeals';
    expect(index.has(neighbour)).toBe(false);
    expect(
      gate(neighbour, new Set([PUBLISHED_OPERATION_ID, HISTORY_OPERATION_ID])),
    ).toEqual({
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'UNLISTED_BINDING',
      operation_class: 'UNMAPPED',
    });
    // An unreadable admission store stays a 503, never a widened allow.
    expect(gate(HISTORY_BINDING, null)).toMatchObject({
      allow: false,
      code: 'RELEASE.AUTHORITY.UNAVAILABLE',
      reason: 'AUTHORITY_UNAVAILABLE',
    });
  });
});
