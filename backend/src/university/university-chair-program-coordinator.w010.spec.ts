import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { UniversityChairController } from './university-chair.controller';
import { UniversityChairSectionsController } from './university-chair-sections.controller';

describe('W010 program coordinator chair workflow policy', () => {
  const rolesFor = (target: object, method: string): string[] =>
    Reflect.getMetadata(ROLES_KEY, (target as any)[method]) ?? [];

  it.each([
    [UniversityChairController.prototype, 'getDeptChairStats'],
    [UniversityChairController.prototype, 'getDeptCourses'],
    [UniversityChairController.prototype, 'getDeptStaff'],
    [UniversityChairController.prototype, 'getDeptCoursesPage'],
    [UniversityChairController.prototype, 'getDeptStaffPage'],
    [UniversityChairSectionsController.prototype, 'createSection'],
    [UniversityChairSectionsController.prototype, 'updateSection'],
  ])('admits program_coordinator to %s.%s', (prototype, method) => {
    const roles = rolesFor(prototype, method as string);
    expect(roles.length).toBeGreaterThan(0);
    expect(roles).toContain(UserRole.PROGRAM_COORDINATOR);
  });

  it('preserves denial for an unrelated lecturer role', () => {
    const handlers = [
      rolesFor(UniversityChairController.prototype, 'getDeptCourses'),
      rolesFor(UniversityChairSectionsController.prototype, 'createSection'),
    ];
    expect(handlers).toHaveLength(2);
    expect(handlers.every((roles) => roles.length > 0)).toBe(true);
    expect(handlers.every((roles) => !roles.includes(UserRole.LECTURER))).toBe(
      true,
    );
  });
});
