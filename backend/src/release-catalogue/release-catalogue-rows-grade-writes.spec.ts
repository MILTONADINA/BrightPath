import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SCHOOL_CAPABILITY_KEY } from '../auth/role-grants/school-capability.guard';
import { academicPublicationListACapabilities } from '../auth/role-grants/role-grant-module-adapters';
import { AcademicPublicationBulkController } from '../academic-publication/academic-publication-bulk.controller';
import { AcademicPublicationGradesController } from '../academic-publication/academic-publication-grades.controller';
import { AcademicPublicationPublicationController } from '../academic-publication/academic-publication-publication.controller';
import { AcademicPublicationReadsController } from '../academic-publication/academic-publication-reads.controller';
import { AcademicPublicationReviewsController } from '../academic-publication/academic-publication-reviews.controller';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import {
  buildExecutionRegistry,
  executionOperationId,
} from '../release-authority/release-authority-execution-registry.helper';
import {
  BACKEND_ARTIFACT_MEMBER,
  RELEASE_CATALOGUE_ENTRIES,
} from './release-catalogue.entries';
import {
  handlerBindings,
  type DiscoveredController,
} from './release-catalogue-binding.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
  type CatalogueGateVerdict,
} from './release-catalogue-gate.helper';

/**
 * FIRST_SCHOOL_PORTAL_V1 rows 30, 32, 33 (grade save, decide, publish; P2
 * runtime plan section D, CTO decisions OPEN-1 and corrected OPEN-2,
 * BP-RELEASE-AC-005). Each row already had its read-back listed; this pins
 * the write of each row, so a release-restricted runtime resolves the exact
 * compiled binding instead of answering UNLISTED_BINDING (class UNMAPPED) for
 * a grant-holding teacher, approver or publisher. Each entry maps to exactly
 * one row and one route; the handler declares that row's school capability
 * and the installed execution registry resolves it at SCHOOL scope. Listing
 * enables nothing: a write is served only when the active manifest admits its
 * own operation id, never because the row's read-back is admitted. Moderation
 * and the bulk draft transform stay unlisted; the review queue read is listed
 * on its own pending id (FR-021-AC-005), on no release list.
 */

const grades = AcademicPublicationGradesController.prototype;
const reviews = AcademicPublicationReviewsController.prototype;
const publication = AcademicPublicationPublicationController.prototype;
const reads = AcademicPublicationReadsController.prototype;
const bulk = AcademicPublicationBulkController.prototype;

/** The write of rows 30, 32, 33, in catalogue order, with its row's read-back. */
const ENTRIES = [
  {
    row: 30,
    requirement: 'BP-GRADE-DRAFT-001',
    id: 'publication.grade.draft.save',
    binding:
      'PUT /api/v1/academic-publication/grades/drafts/:assessmentId/:learnerId',
    controller: AcademicPublicationGradesController,
    handler: grades.saveDraft,
    moduleOperation: OPS.GRADE_DRAFT_SAVE,
    readBack: 'publication.grade.draft.cohort.read',
  },
  {
    row: 32,
    requirement: 'BP-GRADE-APPROVE-001',
    id: 'publication.grade.decide',
    binding: 'POST /api/v1/academic-publication/grades/:versionId/decision',
    controller: AcademicPublicationReviewsController,
    handler: reviews.decide,
    moduleOperation: OPS.GRADE_DECIDE,
    readBack: 'publication.grade.history.read',
  },
  {
    row: 33,
    requirement: 'BP-GRADE-PUBLISH-001',
    id: 'publication.grade.publish',
    binding: 'POST /api/v1/academic-publication/grades/:versionId/publication',
    controller: AcademicPublicationPublicationController,
    handler: publication.publish,
    moduleOperation: OPS.GRADE_PUBLISH,
    readBack: 'publication.grade.published.read',
  },
] as const;

/** Further supporting reads a row holds beside its read-back (FR-023). */
// Reason: the draft list read of the grade chain member (76c8b93981). Ledger BM-172.
// Review file: merge-receipts/verifier-integration4-744e86ccf6.json.
// supervisor ruling 2026-12-23, owner confirms before main
const OTHER_READS: Readonly<Record<string, readonly string[]>> = {
  'BP-GRADE-DRAFT-001': ['publication.grade.draft.assessments.read'],
};

/** Neighbouring routes on the same controllers that no list A row admits here. */
const UNCATALOGUED = [
  {
    controller: AcademicPublicationReviewsController,
    handler: reviews.moderate,
  },
  { controller: AcademicPublicationBulkController, handler: bulk.preview },
  { controller: AcademicPublicationBulkController, handler: bulk.confirm },
] as const;

const CONTROLLERS: readonly DiscoveredController[] = [
  ...ENTRIES,
  ...UNCATALOGUED,
].map((h) => ({ metatype: h.controller, handlers: [h.handler] }));

/** The generated static route inventory (scripts/generate-operation-catalogue.mjs). */
function inventoryIds(): Set<string> {
  const raw = readFileSync(
    join(__dirname, '..', '..', 'operation-catalogue.json'),
    'utf8',
  );
  const doc = JSON.parse(raw) as { operations: { id: string }[] };
  return new Set(doc.operations.map((op) => op.id));
}

const registry = buildExecutionRegistry(RELEASE_CATALOGUE_ENTRIES, CONTROLLERS);
const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);

function gate(
  binding: string,
  admitted: ReadonlySet<string> | null,
): CatalogueGateVerdict {
  return decideCatalogueGate({ binding, index, admitted });
}

function entryById(id: string) {
  const matches = RELEASE_CATALOGUE_ENTRIES.filter(
    (e) => e.catalogue_operation_id === id,
  );
  expect(matches).toHaveLength(1);
  return matches[0];
}

describe('FIRST_SCHOOL_PORTAL_V1 rows 30, 32, 33 grade write release-catalogue entries', () => {
  it('the grade write entries form one contiguous block after the row 35 withdrawal', () => {
    const ids = RELEASE_CATALOGUE_ENTRIES.map((e) => e.catalogue_operation_id);
    const withdraw = ids.indexOf('publication.grade.withdraw');
    expect(withdraw).toBeGreaterThanOrEqual(0);
    expect(ids.slice(withdraw + 1, withdraw + 1 + ENTRIES.length)).toEqual(
      ENTRIES.map((e) => e.id),
    );
  });

  it.each(ENTRIES)(
    'OPEN-2: row $row $requirement has exactly its read-back and its one write',
    ({ requirement, id, readBack }) => {
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (e) => e.requirement_id === requirement,
        ).map((e) => e.catalogue_operation_id),
      ).toEqual([readBack, ...(OTHER_READS[requirement] ?? []), id]);
    },
  );

  it.each(ENTRIES)(
    'row $row $id is a TENANT_SCHOOL_RESOURCE business write bound to $binding',
    ({ id, binding, requirement, readBack }) => {
      const entry = entryById(id);
      expect(entry.binding).toBe(binding);
      expect(entry.requirement_id).toBe(requirement);
      expect(entry.operation_class).toBe('BUSINESS_HTTP');
      expect(entry.artifact_member).toBe(BACKEND_ARTIFACT_MEMBER);
      expect(entry.scope_kind).toBe('TENANT_SCHOOL_RESOURCE');
      expect(entry.authentication_class).toBe('USER');
      expect(entry.data_class).toBe('TENANT_ACADEMIC_RECORD');
      expect(entry.effect_class).toBe('ZERO_OR_ONE');
      expect(entry.idempotency).toBe('INTENT_ID');
      expect(entry.gates).toContain('school-capability');
      expect(entry.gates).toContain('tenant-school-predicate');
      expect(entry.gates).toContain('intent-idempotency');
      expect(entry.gates).toContain('manifest-admission');
      expect(entry.dependencies).toEqual([]);
      expect(entry.acceptance_ids[0]).toBe(
        requirement.replace(/-001$/, '-AC-001'),
      );
      // One register row, one acceptance set: the write carries exactly the
      // ids its row's read-back copied from the requirement register.
      expect(entry.acceptance_ids).toEqual(entryById(readBack).acceptance_ids);
      expect(entry.semantic_digest).toBe(`sem.v1:${id}`);
      expect(validateCatalogueEntry(entry)).toEqual([]);
    },
  );

  it.each(ENTRIES)(
    'row $row $id binding is the compiled route of the handler that holds the $requirement capability',
    ({ binding, controller, handler, requirement, moduleOperation }) => {
      expect(handlerBindings(controller, handler)).toEqual([binding]);
      expect(inventoryIds().has(executionOperationId(binding))).toBe(true);
      expect(Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, handler)).toEqual([
        requirement,
      ]);
      // The module admission behind the handler names the same one duty, so
      // the entry's row and the grant that admits the handler cannot drift.
      expect(academicPublicationListACapabilities(moduleOperation)).toEqual([
        requirement,
      ]);
    },
  );

  it.each(ENTRIES)(
    'row $row: the execution registry declares the $id handler as $binding at SCHOOL scope',
    ({ binding, handler }) => {
      const definition = registry.definitions.get(handler);
      expect(definition).toBeDefined();
      expect(definition!.operation_id).toBe(executionOperationId(binding));
      expect(definition!.operation_id).toBe(`backend:${binding}`);
      expect(definition!.kind).toBe('HTTP');
      expect(definition!.scope_kind).toBe('SCHOOL');
      expect(definition!.authentication).toBe('USER');
      expect(definition!.dependencies).toEqual([]);
    },
  );

  it.each(ENTRIES)(
    'BP-RELEASE-AC-005: row $row $id is served only when the manifest admits its own id',
    ({ id, binding, readBack }) => {
      expect(gate(binding, new Set([id]))).toEqual({
        allow: true,
        catalogue_operation_id: id,
        operation_class: 'BUSINESS_HTTP',
        via: 'MANIFEST',
      });
      // The row's read-back, or every other grade write, admits nothing here.
      const others = new Set<string>([
        readBack,
        'publication.grade.submit',
        'publication.grade.correct',
        'publication.grade.withdraw',
        ...ENTRIES.map((e) => e.id).filter((other) => other !== id),
      ]);
      expect(gate(binding, others)).toMatchObject({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        reason: 'NOT_ADMITTED',
        operation_class: 'BUSINESS_HTTP',
      });
      // Admitting the write does not admit the row's read-back either.
      expect(gate(entryById(readBack).binding, new Set([id]))).toMatchObject({
        allow: false,
        reason: 'NOT_ADMITTED',
      });
      // An unreadable admission store stays a 503, never a widened allow.
      expect(gate(binding, null)).toMatchObject({
        allow: false,
        code: 'RELEASE.AUTHORITY.UNAVAILABLE',
        reason: 'AUTHORITY_UNAVAILABLE',
      });
    },
  );

  it('OPEN-2: no two entries share a route, and moderation and the bulk transform stay undeclared and the review queue is never admitted by these rows', () => {
    // FR-021-AC-005 reverses OPEN-2 for the queue: listed under its own id.
    const [queue] = handlerBindings(
      AcademicPublicationReadsController,
      reads.listReviewQueue,
    );
    expect(index.get(queue)?.requirement_id).toBe(
      'BP-GRADE-REVIEW-QUEUE-READ-001',
    );
    expect(gate(queue, new Set(ENTRIES.map((e) => e.id)))).toMatchObject({
      allow: false,
      reason: 'NOT_ADMITTED',
    });
    const bindings = ENTRIES.map((e) => e.binding);
    expect(new Set(bindings).size).toBe(bindings.length);
    for (const { controller, handler } of UNCATALOGUED) {
      const [binding] = handlerBindings(controller, handler);
      expect(binding).toMatch(/^(GET|POST|PUT) \/api\/v1\//);
      expect(index.has(binding)).toBe(false);
      expect(registry.definitions.has(handler)).toBe(false);
      expect(gate(binding, new Set(ENTRIES.map((e) => e.id)))).toEqual({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        reason: 'UNLISTED_BINDING',
        operation_class: 'UNMAPPED',
      });
    }
  });
});
