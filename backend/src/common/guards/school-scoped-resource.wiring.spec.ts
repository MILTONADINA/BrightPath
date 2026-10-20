import 'reflect-metadata';
import { EnrollmentsClassQueriesController } from '../../enrollments/enrollments-class-queries.controller';
import { EnrollmentsController } from '../../enrollments/enrollments.controller';
import { StudentsController } from '../../students/students.controller';
import { StudentsLifecycleController } from '../../students/students-lifecycle.controller';
import { StudentsTranscriptController } from '../../students/students-transcript.controller';
import { StudentsPagesController } from '../../students/students-pages.controller';
import { StudentsProfileController } from '../../students/students-profile.controller';
import {
  ClassSectionSchoolScopeGuard,
  EnrollmentSchoolScopeGuard,
  StudentSchoolScopeGuard,
} from './school-scoped-resource.guards';

/** INV-TENANCY-013: by-id student / section / enrollment reads stay guarded. */
const guardsOf = (target: object): unknown[] =>
  (Reflect.getMetadata('__guards__', target) as unknown[] | undefined) ?? [];

describe('school scope guard wiring (INV-TENANCY-013)', () => {
  it.each([
    ['StudentsProfileController', StudentsProfileController],
    ['StudentsPagesController', StudentsPagesController],
    ['EnrollmentsController', EnrollmentsController],
    ['StudentsTranscriptController', StudentsTranscriptController],
  ])('%s guards :id / :studentId reads by school', (_name, controller) => {
    expect(guardsOf(controller)).toContain(StudentSchoolScopeGuard);
  });

  it('EnrollmentsClassQueriesController guards sections and enrollments', () => {
    const guards = guardsOf(EnrollmentsClassQueriesController);
    expect(guards).toContain(ClassSectionSchoolScopeGuard);
    expect(guards).toContain(EnrollmentSchoolScopeGuard);
  });

  it('StudentsController.findOne carries the school + teaching-relationship guard', () => {
    expect(guardsOf(StudentsController.prototype.findOne)).toContain(
      StudentSchoolScopeGuard,
    );
  });

  it.each(['updateStatus', 'remove'] as const)(
    'StudentsLifecycleController.%s is guarded (it reads the student tenant-wide)',
    (method) => {
      expect(guardsOf(StudentsLifecycleController.prototype[method])).toContain(
        StudentSchoolScopeGuard,
      );
    },
  );
});
