import { ROLES_KEY, UserRole } from './auth/roles.decorator';
import { AcademicCoursesController } from './academic-courses.controller';
import { EXAM_TIMETABLE_SLOT_ROLES } from './exams/exam-timetable-slot-roles';

/**
 * The exam timetable's Course picker reads /academic/courses, and the id it
 * yields is submitted to the exam-timetable-slot write endpoints. So the read
 * route must admit every role the write route does — otherwise a role that is
 * authorized to build a timetable gets an empty dropdown and cannot fill in a
 * mandatory field.
 *
 * This exists because that is precisely what happened: the picker was repointed
 * from the subjects route (which admits EXAM_OFFICER) to the courses route
 * (which did not), with a comment asserting the two "admit the same roles".
 * Nothing checked that claim, so it shipped. Deriving the expectation from
 * SLOT_ROLES rather than restating it by hand means a future change to either
 * side fails here instead of in production.
 */
describe('/academic/courses reads vs the exam-slot write roles', () => {
  const readRoutes: Array<[string, (...args: never[]) => unknown]> = [
    ['findAllCourses', AcademicCoursesController.prototype.findAllCourses],
    ['findOneCourse', AcademicCoursesController.prototype.findOneCourse],
  ];

  it.each(readRoutes)(
    '%s admits every role that may write an exam timetable slot',
    (_name, handler) => {
      const readRoles = Reflect.getMetadata(ROLES_KEY, handler) as UserRole[];
      expect(Array.isArray(readRoles)).toBe(true);

      const missing = EXAM_TIMETABLE_SLOT_ROLES.filter(
        (role) => !readRoles.includes(role),
      );
      expect(missing).toEqual([]);
    },
  );

  it('names EXAM_OFFICER explicitly, since that is the one that was missing', () => {
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      AcademicCoursesController.prototype.findAllCourses,
    ) as UserRole[];
    expect(roles).toContain(UserRole.EXAM_OFFICER);
  });

  it('does not widen the read beyond the roles already trusted with course data', () => {
    // Guard the other direction too: this test must not become a licence to add
    // arbitrary roles to a tenant-wide course listing.
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      AcademicCoursesController.prototype.findAllCourses,
    ) as UserRole[];
    expect(roles).not.toContain(UserRole.PARENT);
    expect(roles).not.toContain(UserRole.NURSE);
  });
});
