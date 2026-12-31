import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { AcademicGradeLevelsController } from '../academic-grade-levels.controller';
import { AcademicAssessmentPolicyController } from '../academic/academic-assessment-policy.controller';
import { AcademicEnrollmentCreateController } from '../academic/academic-enrollment-create.controller';
import { AcademicPublicationPolicyController } from '../academic-publication/academic-publication-policy.controller';
import { AcademicAssignmentVersionController } from '../academic-versions/academic-assignment-version.controller';
import { AcademicCalendarVersionController } from '../academic-versions/academic-calendar-version.controller';
import { AcademicYearCreateController } from '../academic-versions/academic-year-create.controller';
import { AcademicCohortVersionController } from '../academic-versions/academic-cohort-version.controller';
import { EnrolmentCreateController } from '../enrolment-create/enrolment-create.controller';
import { EnrolmentPolicyController } from '../enrolment-create/enrolment-policy.controller';
import { EnrolmentPrerequisiteController } from '../enrolment-create/enrolment-prerequisite.controller';
import { EnrolmentExitController } from '../enrollments/enrolment-exit.controller';
import { LocalePolicyLevelStructureController } from '../locale-policy/locale-policy-level-structure.controller';
import { LocalePolicySubjectController } from '../locale-policy/locale-policy-subject.controller';
import { MiscEnrollmentHistoryController } from '../misc/misc-enrollment-history.controller';
import { MiscStaffClassTeacherController } from '../misc/misc-staff-class-teacher.controller';
import { ClassTeacherController } from '../academic-versions/class-teacher.controller';
import { TimetableTeacherAssignmentController } from '../timetable/timetable-teacher-assignment.controller';
import {
  buildExecutionRegistry,
  executionOperationId,
} from '../release-authority/release-authority-execution-registry.helper';
import {
  BACKEND_ARTIFACT_MEMBER,
  RELEASE_CATALOGUE_ENTRIES,
} from './release-catalogue.entries';
import {
  reachableIds,
  releaseLists,
} from './release-catalogue-excluded-family.helper';
import {
  handlerBindings,
  type DiscoveredController,
} from './release-catalogue-binding.helper';

/**
 * FIRST_SCHOOL_PORTAL_V1 rows 15-22 (P2 piece P1, CTO decisions OPEN-1 and
 * corrected OPEN-2). Each entry maps to exactly one row; a row has one entry
 * per route that is part of its atomic effect (rows 15-19 and, under the
 * delegated decision of 2026-12-11, row 21: prerequisite then membership;
 * delegated, NOT owner-signed), or one entry (row 22). The row 21
 * prerequisite-policy writes stay out: they are role-label gated. Every binding is the compiled route of the handler that
 * performs that part of the effect, and the installed execution registry
 * resolves the handler to `executionOperationId(binding)` at SCHOOL scope.
 * Row 20 writes are NOT_MAPPED: two separate, complete implementations write
 * two policy stores, and the registry declares none of their write handlers.
 * Its effect-free current publication-policy read is separately catalogued.
 */

const calendar = AcademicCalendarVersionController.prototype;
const levelStructures = LocalePolicyLevelStructureController.prototype;
const subjects = LocalePolicySubjectController.prototype;
const cohorts = AcademicCohortVersionController.prototype;
const assignments = AcademicAssignmentVersionController.prototype;
const create = EnrolmentCreateController.prototype;
const exit = EnrolmentExitController.prototype;
const policies = AcademicAssessmentPolicyController.prototype;
const publicationPolicies = AcademicPublicationPolicyController.prototype;
const legacyLevels = AcademicGradeLevelsController.prototype;
const classTeacher = MiscStaffClassTeacherController.prototype;
const classTeachers = ClassTeacherController.prototype;
const timetableTeacher = TimetableTeacherAssignmentController.prototype;
const prerequisites = EnrolmentPrerequisiteController.prototype;
const prerequisitePolicies = EnrolmentPolicyController.prototype;
const legacyCreate = AcademicEnrollmentCreateController.prototype;
const legacyHistory = MiscEnrollmentHistoryController.prototype;

const CALENDAR = 'BP-ACADEMIC-CALENDAR-001';
const LEVEL = 'BP-ACADEMIC-LEVEL-001';
const SUBJECT = 'BP-ACADEMIC-SUBJECT-001';
const COHORT = 'BP-ACADEMIC-COHORT-001';
const ASSIGNMENT = 'BP-ACADEMIC-ASSIGNMENT-001';

/** Every mapped route of rows 15-22, in catalogue order. */
const ENTRIES = [
  {
    row: 15,
    requirement: CALENDAR,
    id: 'academic.year.create',
    binding: 'POST /api/v1/academic/calendar-years',
    controller: AcademicYearCreateController,
    handler: AcademicYearCreateController.prototype.create,
    dependencies: [],
  },
  {
    row: 15,
    requirement: CALENDAR,
    id: 'academic.calendar.draft',
    binding: 'POST /api/v1/academic/calendars',
    controller: AcademicCalendarVersionController,
    handler: calendar.createDraft,
    dependencies: [],
  },
  {
    row: 15,
    requirement: CALENDAR,
    id: 'academic.calendar.publish',
    binding: 'POST /api/v1/academic/calendars/:id/publish',
    controller: AcademicCalendarVersionController,
    handler: calendar.publish,
    dependencies: ['academic.calendar.draft'],
  },
  {
    row: 16,
    requirement: LEVEL,
    id: 'academic.level_structure.create',
    binding: 'POST /api/v1/academic/level-structures',
    controller: LocalePolicyLevelStructureController,
    handler: levelStructures.create,
    dependencies: [],
  },
  {
    row: 16,
    requirement: LEVEL,
    id: 'academic.level_structure.supersede',
    binding: 'POST /api/v1/academic/level-structures/:id/supersede',
    controller: LocalePolicyLevelStructureController,
    handler: levelStructures.supersede,
    dependencies: ['academic.level_structure.create'],
  },
  {
    row: 17,
    requirement: SUBJECT,
    id: 'academic.subject.create',
    binding: 'POST /api/v1/academic/subject-versions',
    controller: LocalePolicySubjectController,
    handler: subjects.create,
    dependencies: [],
  },
  {
    row: 17,
    requirement: SUBJECT,
    id: 'academic.subject.supersede',
    binding: 'POST /api/v1/academic/subject-versions/:id/supersede',
    controller: LocalePolicySubjectController,
    handler: subjects.supersede,
    dependencies: ['academic.subject.create'],
  },
  {
    row: 17,
    requirement: SUBJECT,
    id: 'academic.subject.archive',
    binding: 'POST /api/v1/academic/subject-versions/:id/archive',
    controller: LocalePolicySubjectController,
    handler: subjects.archive,
    dependencies: ['academic.subject.create'],
  },
  {
    row: 18,
    requirement: COHORT,
    id: 'academic.cohort.publish',
    binding: 'POST /api/v1/academic/cohorts',
    controller: AcademicCohortVersionController,
    handler: cohorts.publish,
    dependencies: [],
  },
  {
    row: 18,
    requirement: COHORT,
    id: 'academic.cohort.supersede',
    binding: 'POST /api/v1/academic/cohorts/:cohortKey/supersede',
    controller: AcademicCohortVersionController,
    handler: cohorts.supersede,
    dependencies: ['academic.cohort.publish'],
  },
  {
    row: 19,
    requirement: ASSIGNMENT,
    id: 'academic.assignment.assign',
    binding: 'POST /api/v1/academic/assignments',
    controller: AcademicAssignmentVersionController,
    handler: assignments.publish,
    dependencies: [],
  },
  {
    row: 19,
    requirement: ASSIGNMENT,
    id: 'academic.assignment.supersede',
    binding: 'POST /api/v1/academic/assignments/:assignmentKey/supersede',
    controller: AcademicAssignmentVersionController,
    handler: assignments.supersede,
    dependencies: ['academic.assignment.assign'],
  },
  {
    row: 19,
    requirement: ASSIGNMENT,
    id: 'academic.assignment.end',
    binding: 'POST /api/v1/academic/assignments/:assignmentKey/end',
    controller: AcademicAssignmentVersionController,
    handler: assignments.end,
    dependencies: ['academic.assignment.assign'],
  },
  // Reason: the two class teacher write rows of member class teacher
  // (edb1da921a). Ledger BM-172.
  // Review file: merge-receipts/verifier-integration4-744e86ccf6.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    row: 19,
    requirement: ASSIGNMENT,
    id: 'academic.class_teacher.assign',
    binding: 'PUT /api/v1/academic/class-teachers/:sectionId',
    controller: ClassTeacherController,
    handler: classTeachers.assign,
    dependencies: [],
  },
  {
    row: 19,
    requirement: ASSIGNMENT,
    id: 'academic.class_teacher.clear',
    binding: 'DELETE /api/v1/academic/class-teachers/:sectionId',
    controller: ClassTeacherController,
    handler: classTeachers.clear,
    dependencies: [],
  },
  {
    row: 21,
    requirement: 'BP-ENROLMENT-CREATE-001',
    id: 'enrolment.prerequisite-policy.draft',
    binding: 'POST /api/v1/enrolment-prerequisite-policies',
    controller: EnrolmentPolicyController,
    handler: prerequisitePolicies.draft,
    dependencies: [],
  },
  {
    row: 21,
    requirement: 'BP-ENROLMENT-CREATE-001',
    id: 'enrolment.prerequisite-policy.publish',
    binding: 'POST /api/v1/enrolment-prerequisite-policies/:id/publish',
    controller: EnrolmentPolicyController,
    handler: prerequisitePolicies.publish,
    dependencies: [],
  },
  {
    row: 21,
    requirement: 'BP-ENROLMENT-CREATE-001',
    id: 'enrolment.prerequisite.authorize',
    binding: 'POST /api/v1/enrolment-prerequisites',
    controller: EnrolmentPrerequisiteController,
    handler: prerequisites.authorize,
    dependencies: [],
  },
  {
    row: 21,
    requirement: 'BP-ENROLMENT-CREATE-001',
    id: 'enrolment.membership.create',
    binding: 'POST /api/v1/enrolment-memberships',
    controller: EnrolmentCreateController,
    handler: create.create,
    dependencies: [],
  },
  {
    row: 22,
    requirement: 'BP-PROGRESSION-WITHDRAW-001',
    id: 'progression.enrolment.withdraw',
    binding: 'POST /api/v1/enrollments/:id/withdraw',
    controller: EnrolmentExitController,
    handler: exit.withdraw,
    dependencies: [],
  },
] as const;

const REQUIREMENTS = [...new Set(ENTRIES.map((e) => e.requirement))];

/** Row 20: two complete implementations over two policy stores. */
const ROW_20 = {
  requirement: 'BP-ASSESSMENT-POLICY-001',
  handlers: [
    {
      controller: AcademicAssessmentPolicyController,
      handler: policies.publish,
    },
    {
      controller: AcademicAssessmentPolicyController,
      handler: policies.supersede,
    },
  ],
} as const;

/**
 * CTO ruling 2026-12-31 (J004, PROVISIONAL): the grade workflow reads
 * academic_publication_policies (loadSignedAcademicPolicy), so the publication
 * policy's draft and sign are the writes that count. Each is listed once under
 * its own pending id, on no release list, with no registry handler. They are
 * not rows of BP-ASSESSMENT-POLICY-001, which still has no write row, and the
 * other store's publish and supersede stay uncatalogued.
 */
const PENDING_POLICY_WRITES = [
  {
    id: 'publication.policy.draft.create',
    handler: publicationPolicies.draft,
  },
  { id: 'publication.policy.sign', handler: publicationPolicies.sign },
] as const;

/** Writes near these rows that are not part of any row's catalogued effect. */
const UNCATALOGUED = [
  {
    controller: AcademicGradeLevelsController,
    handler: legacyLevels.createGradeLevel,
  },
  {
    controller: MiscStaffClassTeacherController,
    handler: classTeacher.assignClassTeacher,
  },
  {
    controller: TimetableTeacherAssignmentController,
    handler: timetableTeacher.assignTeacher,
  },
  {
    controller: AcademicEnrollmentCreateController,
    handler: legacyCreate.create,
  },
  { controller: MiscEnrollmentHistoryController, handler: legacyHistory.exit },
  { controller: EnrolmentExitController, handler: exit.read },
] as const;

const CONTROLLERS: readonly DiscoveredController[] = [
  ...ENTRIES,
  ...ROW_20.handlers,
  {
    controller: AcademicPublicationPolicyController,
    handler: publicationPolicies.current,
  },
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

describe('FIRST_SCHOOL_PORTAL_V1 rows 15-22 release-catalogue entries', () => {
  it('the rows 15-22 entries form one contiguous block in catalogue order', () => {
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
          (e) => e.requirement_id === requirement && e.effect_class !== 'NONE',
        ).map((e) => e.catalogue_operation_id),
      ).toEqual(
        ENTRIES.filter((e) => e.requirement === requirement).map((e) => e.id),
      );
    },
  );

  it('BP-GLOBAL-AC-006 rows 16 and 17 each have exactly one read-only school-date entry, with no effect', () => {
    const reads = RELEASE_CATALOGUE_ENTRIES.filter(
      (e) =>
        e.effect_class === 'NONE' &&
        e.requirement_id.startsWith('BP-ACADEMIC-'),
    );
    expect(
      reads
        .filter((e) => e.catalogue_operation_id.endsWith('.in_force'))
        .map((e) => [e.catalogue_operation_id, e.requirement_id, e.idempotency])
        .sort(),
    ).toEqual([
      ['academic.level_structure.in_force', 'BP-ACADEMIC-LEVEL-001', 'NONE'],
      ['academic.subject.in_force', 'BP-ACADEMIC-SUBJECT-001', 'NONE'],
    ]);
  });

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
      expect(entry.scope_kind).toBe(
        id === 'academic.year.create'
          ? 'TENANT_SCHOOL'
          : 'TENANT_SCHOOL_RESOURCE',
      );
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

  it('row 20 BP-ASSESSMENT-POLICY-001 writes stay uncatalogued and the registry declares none of its write handlers', () => {
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter(
        (e) =>
          e.requirement_id === ROW_20.requirement && e.effect_class !== 'NONE',
      ),
    ).toEqual([]);
    for (const { controller, handler } of ROW_20.handlers) {
      const [binding] = handlerBindings(controller, handler);
      expect(binding).toMatch(/^POST \/api\/v1\//);
      expect(RELEASE_CATALOGUE_ENTRIES.some((e) => e.binding === binding)).toBe(
        false,
      );
      expect(registry.definitions.has(handler)).toBe(false);
    }
  });

  it.each(PENDING_POLICY_WRITES)(
    'J004 $id is one pending row on no release list with no registry handler',
    ({ id, handler }) => {
      const [binding] = handlerBindings(
        AcademicPublicationPolicyController,
        handler,
      );
      const rows = RELEASE_CATALOGUE_ENTRIES.filter(
        (e) => e.binding === binding,
      );
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        catalogue_operation_id: id,
        requirement_id: id,
        acceptance_ids: [id],
      });
      expect(
        reachableIds(RELEASE_CATALOGUE_ENTRIES, releaseLists()).has(id),
      ).toBe(false);
      expect(registry.definitions.has(handler)).toBe(false);
    },
  );

  it('row 20 lists only the effect-free own-school current policy read', () => {
    const entries = RELEASE_CATALOGUE_ENTRIES.filter(
      (entry) => entry.requirement_id === ROW_20.requirement,
    );
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      catalogue_operation_id: 'publication.policy.current.read',
      binding: 'GET /api/v1/academic-publication/policy/current',
      scope_kind: 'TENANT_SCHOOL',
      authentication_class: 'USER',
      effect_class: 'NONE',
      idempotency: 'NONE',
      dependencies: [],
      acceptance_ids: ['BP-ASSESSMENT-POLICY-AC-001'],
    });
    expect(validateCatalogueEntry(entries[0])).toEqual([]);
    expect(entries[0].gates).toEqual([
      'supabase-session',
      'school-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ]);
    expect(
      handlerBindings(
        AcademicPublicationPolicyController,
        publicationPolicies.current,
      ),
    ).toEqual([entries[0].binding]);
    expect(registry.definitions.get(publicationPolicies.current)).toMatchObject(
      {
        operation_id: executionOperationId(entries[0].binding),
        scope_kind: 'SCHOOL',
        authentication: 'USER',
      },
    );
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 the read of who may be assigned is one effect-free entry', () => {
    const entries = RELEASE_CATALOGUE_ENTRIES.filter(
      (entry) =>
        entry.catalogue_operation_id === 'timetable.assignable_teacher.list',
    );
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      binding: 'GET /api/v1/timetables/assign-teacher/candidates',
      requirement_id: ASSIGNMENT,
      scope_kind: 'TENANT_SCHOOL_RESOURCE',
      effect_class: 'NONE',
      idempotency: 'NONE',
      dependencies: [],
    });
    expect(validateCatalogueEntry(entries[0])).toEqual([]);
    expect(
      handlerBindings(
        TimetableTeacherAssignmentController,
        timetableTeacher.assignableTeachers,
      ),
    ).toEqual([entries[0].binding]);
  });

  it('OPEN-2: no two entries share a route, and sibling and legacy writes stay undeclared', () => {
    const bindings = ENTRIES.map((e) => e.binding);
    expect(new Set(bindings).size).toBe(bindings.length);
    for (const { controller, handler } of UNCATALOGUED) {
      const [binding] = handlerBindings(controller, handler);
      expect(binding).toMatch(/^(GET|POST) \/api\/v1\//);
      expect(RELEASE_CATALOGUE_ENTRIES.some((e) => e.binding === binding)).toBe(
        false,
      );
      expect(registry.definitions.has(handler)).toBe(false);
    }
  });
});
