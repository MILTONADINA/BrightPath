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

/** Handlers of a controller whose route path carries a by-id parameter. */
const byIdHandlers = (controller: { prototype: object }): string[] =>
  Object.getOwnPropertyNames(controller.prototype).filter((name) => {
    if (name === 'constructor') return false;
    const handler: unknown = Reflect.get(controller.prototype, name);
    if (typeof handler !== 'function') return false;
    const path: unknown = Reflect.getMetadata('path', handler);
    return typeof path === 'string' && /:(id|studentId)\b/.test(path);
  });

describe('school scope guard wiring (INV-TENANCY-013)', () => {
  // StudentsProfileController also serves the legacy counselling doors, which
  // carry the counselling guards and no by-id parameter (feature 10 FR-007), so
  // its school guard sits on the by-id handlers. Every such handler must carry
  // it, at class or handler level; a new by-id route without it fails here.
  it('StudentsProfileController guards every :id / :studentId read by school', () => {
    const handlers = byIdHandlers(StudentsProfileController);
    expect(handlers).toEqual(['getCoursesCount']);
    for (const name of handlers) {
      const handler: object = Reflect.get(
        StudentsProfileController.prototype,
        name,
      );
      expect([
        ...guardsOf(StudentsProfileController),
        ...guardsOf(handler),
      ]).toContain(StudentSchoolScopeGuard);
    }
  });

  it.each([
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
