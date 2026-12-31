import { AcademicAssessmentAssignmentsController } from '../academic/academic-assessment-assignments.controller';
import { AcademicAssessmentReadController } from '../academic/academic-assessment-read.controller';
import { AcademicPublicationReadsController } from '../academic-publication/academic-publication-reads.controller';
import { AcademicAssignmentVersionController } from '../academic-versions/academic-assignment-version.controller';
import { LocalePolicyLevelStructureController } from '../locale-policy/locale-policy-level-structure.controller';
import { LocalePolicySubjectController } from '../locale-policy/locale-policy-subject.controller';
import { LocalePolicySettingsController } from '../settings/locale-policy.controller';
import { AttendanceMarkableClassesController } from '../attendance/attendance-markable-classes.controller';
import { AssessmentsReadController } from '../assessments/assessments-read.controller';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { handlerBindings } from './release-catalogue-binding.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from './release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

/**
 * Reads a journey screen needs, classed in the operation catalogue and left
 * disabled: each cites its own id pending registration (ledger BM-296), is on
 * no release list, and is served only when the active manifest admits its own
 * operation id.
 */
const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);

function expectCatalogued(read: {
  id: string;
  binding: string;
  requirement: string;
  controller: unknown;
  handler: unknown;
}): void {
  const entry = index.get(read.binding);
  expect(entry?.catalogue_operation_id).toBe(read.id);
  expect(entry!.requirement_id).toBe(read.requirement);
  expect(entry!.operation_class).toBe('BUSINESS_HTTP');
  expect(entry!.effect_class).toBe('NONE');
  expect(entry!.idempotency).toBe('NONE');
  expect(entry!.boot_rule).toBeUndefined();
  expect(validateCatalogueEntry(entry!)).toEqual([]);
  expect(handlerBindings(read.controller, read.handler)).toEqual([
    read.binding,
  ]);
  const verdict = (admitted: ReadonlySet<string> | null) =>
    decideCatalogueGate({ binding: read.binding, index, admitted });
  expect(verdict(null).allow).toBe(false);
  expect(verdict(new Set()).allow).toBe(false);
  expect(verdict(new Set([read.id])).allow).toBe(true);
}

it('BP-GRADE-PUBLISH-001 FR-019 FR-019-AC-006: the assessment chooser read is catalogued and refused until its own id is admitted', () => {
  expectCatalogued({
    id: 'assessments.assessment.list',
    binding: 'GET /api/v1/assessments',
    requirement: 'BP-ASSESSMENT-LIST-READ-001',
    controller: AssessmentsReadController,
    handler: AssessmentsReadController.prototype.findAll,
  });
});

it('BP-GRADE-APPROVE-001 FR-021 FR-021-AC-005: the review queue read is catalogued and refused until its own id is admitted', () => {
  expectCatalogued({
    id: 'publication.grade.review_queue.read',
    binding: 'GET /api/v1/academic-publication/grades/review-queue',
    requirement: 'BP-GRADE-REVIEW-QUEUE-READ-001',
    controller: AcademicPublicationReadsController,
    handler: AcademicPublicationReadsController.prototype.listReviewQueue,
  });
});

it('BP-GRADE-APPROVE-001 FR-021 FR-021-AC-005: the assessment definition list is catalogued and refused until its own id is admitted', () => {
  expectCatalogued({
    id: 'academic.assessment_definition.list',
    binding: 'GET /api/v1/academic/assessments',
    requirement: 'BP-ASSESSMENT-DEFINITION-LIST-001',
    controller: AcademicAssessmentReadController,
    handler: AcademicAssessmentReadController.prototype.list,
  });
});

it('BP-GRADE-APPROVE-001 FR-021 FR-021-AC-005: the school assignment list is catalogued and refused until its own id is admitted', () => {
  expectCatalogued({
    id: 'academic.assessment_assignment.list_school',
    binding: 'GET /api/v1/academic/assessment-assignments/school',
    requirement: 'BP-ASSESSMENT-ASSIGNMENT-SCHOOL-LIST-001',
    controller: AcademicAssessmentAssignmentsController,
    handler: AcademicAssessmentAssignmentsController.prototype.school,
  });
});

it('BP-ACADEMIC-ASSIGNMENT-001 FR-001: the assignment list read is catalogued and refused until its own id is admitted', () => {
  expectCatalogued({
    id: 'academic.assignment.list',
    binding: 'GET /api/v1/academic/assignments',
    requirement: 'BP-ACADEMIC-ASSIGNMENT-LIST-001',
    controller: AcademicAssignmentVersionController,
    handler: AcademicAssignmentVersionController.prototype.list,
  });
});

it('BP-ACADEMIC-LEVEL-001 FR-012: the level structure list is catalogued and refused until its own id is admitted', () => {
  expectCatalogued({
    id: 'academic.level_structure.list',
    binding: 'GET /api/v1/academic/level-structures',
    requirement: 'BP-ACADEMIC-LEVEL-LIST-001',
    controller: LocalePolicyLevelStructureController,
    handler: LocalePolicyLevelStructureController.prototype.list,
  });
});

it('BP-ACADEMIC-SUBJECT-001 FR-012: the subject list is catalogued and refused until its own id is admitted', () => {
  expectCatalogued({
    id: 'academic.subject.list',
    binding: 'GET /api/v1/academic/subject-versions',
    requirement: 'BP-ACADEMIC-SUBJECT-LIST-001',
    controller: LocalePolicySubjectController,
    handler: LocalePolicySubjectController.prototype.list,
  });
});

it('BP-ACADEMIC-LEVEL-001 FR-012: the school locale policy read is catalogued and refused until its own id is admitted', () => {
  expectCatalogued({
    id: 'locale.policy.read',
    binding: 'GET /api/v1/settings/locale-policy',
    requirement: 'BP-LOCALE-POLICY-READ-001',
    controller: LocalePolicySettingsController,
    handler: LocalePolicySettingsController.prototype.view,
  });
});

it('BP-ASSESSMENT-DEFINE-001 AC-OWN-ASSIGNMENTS-CATALOGUE: the own-assignment read is catalogued and refused until its own id is admitted', () => {
  expectCatalogued({
    id: 'academic.assessment_assignment.list_mine',
    binding: 'GET /api/v1/academic/assessment-assignments',
    requirement: 'BP-ASSESSMENT-ASSIGNMENT-MINE-LIST-001',
    controller: AcademicAssessmentAssignmentsController,
    handler: AcademicAssessmentAssignmentsController.prototype.mine,
  });
});

it('BP-ATTENDANCE-CAPTURE-001 FR-002 FR-002-AC-MARKABLE-CATALOGUE: the markable-classes read is catalogued and refused until its own id is admitted', () => {
  expectCatalogued({
    id: 'attendance.class.markable_list',
    binding: 'GET /api/v1/attendance/markable-classes',
    requirement: 'BP-ATTENDANCE-MARKABLE-CLASS-LIST-001',
    controller: AttendanceMarkableClassesController,
    handler: AttendanceMarkableClassesController.prototype.findMarkableClasses,
  });
});
