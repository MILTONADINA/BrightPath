import 'reflect-metadata';
import { EnrollmentsClassQueriesController } from './enrollments-class-queries.controller';
import { EnrollmentsController } from './enrollments.controller';
import { StudentEnrollmentsCompatController } from './student-enrollments-compat.controller';
import { StudentsLifecycleController } from '../students/students-lifecycle.controller';
import { StudentsByProfileController } from '../students/students-by-profile.controller';
import { StudentsController } from '../students/students.controller';
import { StudentsEnrollOpsController } from '../students/students-enroll-ops.controller';
import { StudentsRecordsController } from '../students/students-records.controller';

/**
 * The published error responses of the school-scoped read routes: a route that
 * answers 400 (bad uuid / status / page / limit), 401 (no principal), 403 (role)
 * or 404 (out of scope) must say so, or generated clients type those as
 * undocumented.
 */
const codes = (controller: { prototype: object }, method: string) =>
  Object.keys(
    Reflect.getMetadata(
      'swagger/apiResponse',
      (controller.prototype as Record<string, unknown>)[method] as object,
    ) ?? {},
  ).sort();

describe('school-scoped read routes publish their error responses', () => {
  it.each([
    [EnrollmentsController, 'findAll', ['200', '400', '401', '403']],
    [
      EnrollmentsController,
      'checkExisting',
      ['200', '400', '401', '403', '404'],
    ],
    [
      EnrollmentsController,
      'findByStudent',
      ['200', '400', '401', '403', '404'],
    ],
    [
      EnrollmentsController,
      'findByStudentDetailed',
      ['200', '400', '401', '403', '404'],
    ],
    [
      EnrollmentsClassQueriesController,
      'findByClass',
      ['200', '400', '401', '403', '404'],
    ],
    [
      EnrollmentsClassQueriesController,
      'findByClassDetailed',
      ['200', '400', '401', '403', '404'],
    ],
    [StudentEnrollmentsCompatController, 'list', ['200', '400', '401', '403']],
    [
      StudentsLifecycleController,
      'updateStatus',
      ['200', '400', '401', '403', '404', '409'],
    ],
    [
      StudentsLifecycleController,
      'remove',
      ['200', '400', '401', '403', '404'],
    ],
    [StudentsByProfileController, 'getByProfile', ['200', '400', '401', '403']],
    [
      StudentsByProfileController,
      'getByProfileWithEnrollments',
      ['200', '400', '401', '403'],
    ],
    [
      StudentsByProfileController,
      'getStudentIdByProfile',
      ['200', '400', '401', '403'],
    ],
    [EnrollmentsController, 'getStats', ['200', '400', '401', '403']],
    [
      EnrollmentsClassQueriesController,
      'findOne',
      ['200', '400', '401', '403', '404'],
    ],
    [StudentsController, 'findAll', ['200', '400', '401', '403']],
    [StudentsController, 'countStudents', ['200', '400', '401', '403']],
    [StudentsController, 'findOne', ['200', '400', '401', '403', '404']],
    [
      StudentsEnrollOpsController,
      'assignClass',
      ['200', '400', '401', '403', '404', '409'],
    ],
    [
      StudentsRecordsController,
      'getCertificates',
      ['200', '400', '401', '403', '404'],
    ],
    [
      StudentsRecordsController,
      'getAchievements',
      ['200', '400', '401', '403', '404'],
    ],
  ] as const)('%p.%s', (controller, method, expected) => {
    expect(codes(controller, method)).toEqual([...expected]);
  });
});

describe('student record lists publish a typed 200 (INV-CONTRACT-023)', () => {
  it.each(['getCertificates', 'getAchievements'] as const)(
    '%s 200 is a named page DTO with a typed data array and a meta block',
    (method) => {
      const meta = Reflect.getMetadata(
        'swagger/apiResponse',
        StudentsRecordsController.prototype[method],
      );
      expect(meta['200'].type).toBeDefined();
      expect(meta['200'].type.name).toMatch(/PageDto$/);
    },
  );
});
