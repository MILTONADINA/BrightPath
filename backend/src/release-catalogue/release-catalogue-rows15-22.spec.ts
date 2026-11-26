import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { AcademicGradeLevelsController } from '../academic-grade-levels.controller';
import { AcademicAssessmentPolicyController } from '../academic/academic-assessment-policy.controller';
import { AcademicEnrollmentCreateController } from '../academic/academic-enrollment-create.controller';
import { AcademicAssignmentVersionController } from '../academic-versions/academic-assignment-version.controller';
import { AcademicCalendarVersionController } from '../academic-versions/academic-calendar-version.controller';
import { AcademicCohortVersionController } from '../academic-versions/academic-cohort-version.controller';
import { EnrolmentCreateController } from '../enrolment-create/enrolment-create.controller';
import { EnrolmentPolicyController } from '../enrolment-create/enrolment-policy.controller';
import { EnrolmentPrerequisiteController } from '../enrolment-create/enrolment-prerequisite.controller';
import { EnrolmentExitController } from '../enrollments/enrolment-exit.controller';
import { LocalePolicySubjectController } from '../locale-policy/locale-policy-subject.controller';
import { MiscEnrollmentHistoryController } from '../misc/misc-enrollment-history.controller';
import {
  buildExecutionRegistry,
  executionOperationId,
} from '../release-authority/release-authority-execution-registry.helper';
import {
  BACKEND_ARTIFACT_MEMBER,
  RELEASE_CATALOGUE_ENTRIES,
} from './release-catalogue.entries';
import { ACADEMIC_ROW_CATALOGUE_ENTRIES } from './release-catalogue.entries-academic';
import {
  handlerBindings,
  type DiscoveredController,
} from './release-catalogue-binding.helper';

/**
 * FIRST_SCHOOL_PORTAL_V1 rows 15-22 (P2 piece P1, CTO decisions OPEN-1 and
 * OPEN-2). Rows 21 and 22 each have exactly one typed entry whose one binding
 * is the compiled route of the handler that performs the row's effect, and the
 * installed execution registry resolves that handler to
 * `executionOperationId(binding)` at SCHOOL scope. Rows 15-20 are NOT_MAPPED:
 * their effect is split over several routes (15, 17-20) or the handler has no
 * school predicate (16), so no entry names them and the registry declares
 * none of their handlers.
 */

const create = EnrolmentCreateController.prototype;
const exit = EnrolmentExitController.prototype;
const calendar = AcademicCalendarVersionController.prototype;
const levels = AcademicGradeLevelsController.prototype;
const subjects = LocalePolicySubjectController.prototype;
const cohorts = AcademicCohortVersionController.prototype;
const assignments = AcademicAssignmentVersionController.prototype;
const policies = AcademicAssessmentPolicyController.prototype;
const prerequisites = EnrolmentPrerequisiteController.prototype;
const prerequisitePolicies = EnrolmentPolicyController.prototype;
const legacyCreate = AcademicEnrollmentCreateController.prototype;
const legacyHistory = MiscEnrollmentHistoryController.prototype;

/** Each NOT_MAPPED row with the write handlers that its effect spans. */
const NOT_MAPPED = [
  {
    row: 15,
    requirement: 'BP-ACADEMIC-CALENDAR-001',
    controller: AcademicCalendarVersionController,
    handlers: [calendar.createDraft, calendar.publish],
  },
  {
    row: 16,
    requirement: 'BP-ACADEMIC-LEVEL-001',
    controller: AcademicGradeLevelsController,
    handlers: [levels.createGradeLevel],
  },
  {
    row: 17,
    requirement: 'BP-ACADEMIC-SUBJECT-001',
    controller: LocalePolicySubjectController,
    handlers: [subjects.create, subjects.supersede],
  },
  {
    row: 18,
    requirement: 'BP-ACADEMIC-COHORT-001',
    controller: AcademicCohortVersionController,
    handlers: [cohorts.publish, cohorts.supersede],
  },
  {
    row: 19,
    requirement: 'BP-ACADEMIC-ASSIGNMENT-001',
    controller: AcademicAssignmentVersionController,
    handlers: [assignments.publish, assignments.end],
  },
  {
    row: 20,
    requirement: 'BP-ASSESSMENT-POLICY-001',
    controller: AcademicAssessmentPolicyController,
    handlers: [policies.publish, policies.supersede],
  },
] as const;

const CONTROLLERS: readonly DiscoveredController[] = [
  { metatype: EnrolmentCreateController, handlers: [create.create] },
  { metatype: EnrolmentExitController, handlers: [exit.withdraw, exit.read] },
  {
    metatype: EnrolmentPrerequisiteController,
    handlers: [prerequisites.authorize],
  },
  {
    metatype: EnrolmentPolicyController,
    handlers: [prerequisitePolicies.draft, prerequisitePolicies.publish],
  },
  {
    metatype: AcademicEnrollmentCreateController,
    handlers: [legacyCreate.create],
  },
  { metatype: MiscEnrollmentHistoryController, handlers: [legacyHistory.exit] },
  ...NOT_MAPPED.map((r) => ({
    metatype: r.controller,
    handlers: [...r.handlers],
  })),
];

const ROWS = [
  {
    row: 21,
    requirement: 'BP-ENROLMENT-CREATE-001',
    id: 'enrolment.membership.create',
    binding: 'POST /api/v1/enrolment-memberships',
    controller: EnrolmentCreateController,
    handler: create.create,
  },
  {
    row: 22,
    requirement: 'BP-PROGRESSION-WITHDRAW-001',
    id: 'progression.enrolment.withdraw',
    binding: 'POST /api/v1/enrollments/:id/withdraw',
    controller: EnrolmentExitController,
    handler: exit.withdraw,
  },
] as const;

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

describe('FIRST_SCHOOL_PORTAL_V1 rows 15-22 release-catalogue entries', () => {
  it('the academic entries file is spread, whole and once, into the catalogue', () => {
    expect(
      ACADEMIC_ROW_CATALOGUE_ENTRIES.map((e) => e.catalogue_operation_id),
    ).toEqual(ROWS.map((r) => r.id));
    for (const entry of ACADEMIC_ROW_CATALOGUE_ENTRIES) {
      expect(RELEASE_CATALOGUE_ENTRIES.filter((e) => e === entry)).toHaveLength(
        1,
      );
    }
  });

  it.each(ROWS)(
    'row $row $requirement has exactly one typed entry, $id',
    ({ requirement, id, binding }) => {
      const forRow = RELEASE_CATALOGUE_ENTRIES.filter(
        (e) => e.requirement_id === requirement,
      );
      expect(forRow.map((e) => e.catalogue_operation_id)).toEqual([id]);
      const entry = forRow[0];
      expect(entry.binding).toBe(binding);
      expect(entry.operation_class).toBe('BUSINESS_HTTP');
      expect(entry.artifact_member).toBe(BACKEND_ARTIFACT_MEMBER);
      expect(entry.scope_kind).toBe('TENANT_SCHOOL_RESOURCE');
      expect(entry.effect_class).toBe('ZERO_OR_ONE');
      expect(entry.idempotency).toBe('INTENT_ID');
      expect(entry.acceptance_ids.length).toBeGreaterThan(0);
      expect(validateCatalogueEntry(entry)).toEqual([]);
    },
  );

  it.each(ROWS)(
    'row $row binding resolves to the registered controller route',
    ({ binding, controller, handler }) => {
      expect(handlerBindings(controller, handler)).toEqual([binding]);
      expect(inventoryIds().has(executionOperationId(binding))).toBe(true);
    },
  );

  it.each(ROWS)(
    'row $row: the execution registry declares the handler as $binding at SCHOOL scope',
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

  it.each(NOT_MAPPED)(
    'row $row $requirement is not catalogued and the registry declares none of its handlers',
    ({ requirement, controller, handlers }) => {
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (e) => e.requirement_id === requirement,
        ),
      ).toEqual([]);
      for (const handler of handlers) {
        const [binding] = handlerBindings(controller, handler);
        expect(binding).toMatch(/^POST \/api\/v1\//);
        expect(
          RELEASE_CATALOGUE_ENTRIES.some((e) => e.binding === binding),
        ).toBe(false);
        expect(registry.definitions.has(handler)).toBe(false);
      }
    },
  );

  it('OPEN-2: the rows share no route, and prerequisite, policy and legacy enrolment routes stay undeclared', () => {
    const bindings = ROWS.map((r) => r.binding);
    expect(new Set(bindings).size).toBe(bindings.length);
    for (const handler of [
      exit.read,
      prerequisites.authorize,
      prerequisitePolicies.draft,
      prerequisitePolicies.publish,
      legacyCreate.create,
      legacyHistory.exit,
    ]) {
      expect(registry.definitions.has(handler)).toBe(false);
    }
  });
});
