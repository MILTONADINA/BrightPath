import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { AcademicAssessmentReadController } from '../academic/academic-assessment-read.controller';
import { AcademicStructureController } from '../academic/academic-structure.controller';
import { AcademicPublicationGradesController } from '../academic-publication/academic-publication-grades.controller';
import { AcademicPublicationPublicationController } from '../academic-publication/academic-publication-publication.controller';
import { GradesRevisionController } from '../grades/grades-revision.controller';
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

/**
 * FIRST_SCHOOL_PORTAL_V1 rows 29, 31, 34, 35 (grades; P2 piece P1, CTO
 * decisions OPEN-1 and corrected OPEN-2). Each entry maps to exactly one row;
 * row 29 has one entry per route of its effect (define, change), rows 31, 34
 * and 35 one entry each. Every binding is the compiled route of the handler
 * that performs that part of the effect, and the installed execution registry
 * resolves the handler to `executionOperationId(binding)` at SCHOOL scope.
 * The legacy role-label grade revision writes and the definition reads and
 * preview stay uncatalogued.
 */

const structure = AcademicStructureController.prototype;
const grades = AcademicPublicationGradesController.prototype;
const publication = AcademicPublicationPublicationController.prototype;
const assessmentReads = AcademicAssessmentReadController.prototype;
const legacyRevisions = GradesRevisionController.prototype;

const DEFINE = 'BP-ASSESSMENT-DEFINE-001';

/** Every mapped route of rows 29, 31, 34, 35, in catalogue order. */
const ENTRIES = [
  {
    row: 29,
    requirement: DEFINE,
    id: 'academic.assessment_definition.define',
    binding: 'POST /api/v1/academic/assessments',
    controller: AcademicStructureController,
    handler: structure.define,
    dependencies: [],
  },
  {
    row: 29,
    requirement: DEFINE,
    id: 'academic.assessment_definition.change',
    binding: 'PUT /api/v1/academic/assessments/:id',
    controller: AcademicStructureController,
    handler: structure.change,
    dependencies: ['academic.assessment_definition.define'],
  },
  {
    row: 31,
    requirement: 'BP-GRADE-SUBMIT-001',
    id: 'publication.grade.submit',
    binding: 'POST /api/v1/academic-publication/grades/submissions',
    controller: AcademicPublicationGradesController,
    handler: grades.submit,
    dependencies: [],
  },
  {
    row: 34,
    requirement: 'BP-GRADE-CORRECT-001',
    id: 'publication.grade.correct',
    binding: 'POST /api/v1/academic-publication/grades/:versionId/corrections',
    controller: AcademicPublicationPublicationController,
    handler: publication.correct,
    dependencies: [],
  },
  {
    row: 35,
    requirement: 'BP-GRADE-WITHDRAW-001',
    id: 'publication.grade.withdraw',
    binding: 'POST /api/v1/academic-publication/grades/:versionId/withdrawal',
    controller: AcademicPublicationPublicationController,
    handler: publication.withdraw,
    dependencies: [],
  },
] as const;

const REQUIREMENTS = [...new Set(ENTRIES.map((e) => e.requirement))];

/** Routes near these rows that are not part of any row's catalogued effect. */
const UNCATALOGUED = [
  {
    controller: GradesRevisionController,
    handler: legacyRevisions.requestRevision,
  },
  {
    controller: GradesRevisionController,
    handler: legacyRevisions.decideRevision,
  },
  {
    controller: GradesRevisionController,
    handler: legacyRevisions.listRevisions,
  },
  {
    controller: AcademicAssessmentReadController,
    handler: assessmentReads.versions,
  },
  {
    controller: AcademicAssessmentReadController,
    handler: assessmentReads.preview,
  },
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

describe('FIRST_SCHOOL_PORTAL_V1 rows 29, 31, 34, 35 release-catalogue entries', () => {
  it('the grades entries form one contiguous block in catalogue order', () => {
    const ids = RELEASE_CATALOGUE_ENTRIES.map((e) => e.catalogue_operation_id);
    const first = ids.indexOf(ENTRIES[0].id);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(ids.slice(first, first + ENTRIES.length)).toEqual(
      ENTRIES.map((e) => e.id),
    );
  });

  it.each(REQUIREMENTS)(
    'OPEN-2: row %s has exactly its listed entries, one per route of its effect',
    (requirement) => {
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (e) => e.requirement_id === requirement,
        ).map((e) => e.catalogue_operation_id),
      ).toEqual(
        ENTRIES.filter((e) => e.requirement === requirement).map((e) => e.id),
      );
    },
  );

  it.each(ENTRIES)(
    'row $row $id is a TENANT_SCHOOL_RESOURCE business entry bound to $binding',
    ({ id, binding, requirement, dependencies }) => {
      const matches = RELEASE_CATALOGUE_ENTRIES.filter(
        (e) => e.catalogue_operation_id === id,
      );
      expect(matches).toHaveLength(1);
      const entry = matches[0];
      expect(entry.binding).toBe(binding);
      expect(entry.requirement_id).toBe(requirement);
      expect(entry.operation_class).toBe('BUSINESS_HTTP');
      expect(entry.artifact_member).toBe(BACKEND_ARTIFACT_MEMBER);
      expect(entry.scope_kind).toBe('TENANT_SCHOOL_RESOURCE');
      expect(entry.data_class).toBe('TENANT_ACADEMIC_RECORD');
      expect(entry.effect_class).toBe('ZERO_OR_ONE');
      expect(entry.idempotency).toBe('INTENT_ID');
      expect(entry.dependencies).toEqual(dependencies);
      expect(entry.acceptance_ids[0]).toBe(
        requirement.replace(/-001$/, '-AC-001'),
      );
      expect(validateCatalogueEntry(entry)).toEqual([]);
    },
  );

  it.each(ENTRIES)(
    'row $row $id binding resolves to the registered controller route',
    ({ binding, controller, handler }) => {
      expect(handlerBindings(controller, handler)).toEqual([binding]);
      expect(inventoryIds().has(executionOperationId(binding))).toBe(true);
    },
  );

  it.each(ENTRIES)(
    'row $row: the execution registry declares the $id handler as $binding at SCHOOL scope',
    ({ binding, handler, dependencies }) => {
      const definition = registry.definitions.get(handler);
      expect(definition).toBeDefined();
      expect(definition!.operation_id).toBe(executionOperationId(binding));
      expect(definition!.operation_id).toBe(`backend:${binding}`);
      expect(definition!.kind).toBe('HTTP');
      expect(definition!.scope_kind).toBe('SCHOOL');
      expect(definition!.authentication).toBe('USER');
      expect(definition!.dependencies).toEqual(
        dependencies.map((dep) =>
          executionOperationId(ENTRIES.find((e) => e.id === dep)!.binding),
        ),
      );
    },
  );

  it('OPEN-2: no two entries share a route, and legacy writes and supporting reads stay undeclared', () => {
    const bindings = ENTRIES.map((e) => e.binding);
    expect(new Set(bindings).size).toBe(bindings.length);
    for (const { controller, handler } of UNCATALOGUED) {
      const [binding] = handlerBindings(controller, handler);
      expect(binding).toMatch(/^(GET|POST|PUT) \/api\/v1\//);
      expect(RELEASE_CATALOGUE_ENTRIES.some((e) => e.binding === binding)).toBe(
        false,
      );
      expect(registry.definitions.has(handler)).toBe(false);
    }
    // FR-021-AC-005 reverses OPEN-2 for the definition list: listed under its
    // own id, on no release list, and no row of this set admits it.
    const [list] = handlerBindings(
      AcademicAssessmentReadController,
      assessmentReads.list,
    );
    expect(
      RELEASE_CATALOGUE_ENTRIES.find((e) => e.binding === list)?.requirement_id,
    ).toBe('BP-ASSESSMENT-DEFINITION-LIST-001');
    expect(registry.definitions.has(assessmentReads.list)).toBe(false);
  });
});
