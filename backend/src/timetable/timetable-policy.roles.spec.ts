import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { TimetableEntriesCrudController } from './timetable-entries-crud.controller';
import { TimetableEntryDeletionController } from './timetable-entry-deletion.controller';
import { TimetableLifecycleController } from './timetable-lifecycle.controller';
import { TimetableOptionsController } from './timetable-options.controller';
import { TimetableController } from './timetable.controller';
import {
  TIMETABLE_ACTIVE_READ_ROLES,
  TIMETABLE_READ_ROLES,
  TIMETABLE_WRITE_ROLES,
} from './timetable-policy.roles';

const rolesFor = (controller: object, method: string) =>
  Reflect.getMetadata(
    ROLES_KEY,
    (controller as Record<string, unknown>)[method],
  ) as string[];

describe('timetable role policy', () => {
  it.each([UserRole.DEPUTY_ACADEMICS, UserRole.DIRECTOR_OF_STUDIES])(
    'admits %s to timetable reads, creation, updates, and option data',
    (role) => {
      expect(TIMETABLE_READ_ROLES).toContain(role);
      expect(TIMETABLE_WRITE_ROLES).toContain(role);
      expect(
        rolesFor(TimetableLifecycleController.prototype, 'findActive'),
      ).toContain(role);
      expect(
        rolesFor(TimetableEntriesCrudController.prototype, 'createEntry'),
      ).toContain(role);
      expect(
        rolesFor(TimetableEntriesCrudController.prototype, 'updateEntry'),
      ).toContain(role);
      expect(
        rolesFor(TimetableOptionsController.prototype, 'subjects'),
      ).toContain(role);
    },
  );

  it('preserves established admin, principal, teacher, and student access', () => {
    expect(TIMETABLE_WRITE_ROLES).toEqual(
      expect.arrayContaining([UserRole.ADMIN, UserRole.PRINCIPAL]),
    );
    expect(TIMETABLE_READ_ROLES).toContain(UserRole.TEACHER);
    expect(TIMETABLE_ACTIVE_READ_ROLES).toContain(UserRole.STUDENT);
  });

  it('does not broaden scheduling authority to an unrelated finance role', () => {
    expect(TIMETABLE_READ_ROLES).not.toContain(UserRole.BURSAR);
    expect(TIMETABLE_WRITE_ROLES).not.toContain(UserRole.BURSAR);
  });

  it('does not turn timetable update permission into delete permission', () => {
    const destructiveRoutes = [
      rolesFor(TimetableEntryDeletionController.prototype, 'removeEntry'),
      rolesFor(
        TimetableEntryDeletionController.prototype,
        'clearClassTimetable',
      ),
      rolesFor(TimetableController.prototype, 'remove'),
      rolesFor(TimetableController.prototype, 'clearTimetable'),
    ];
    for (const deleteRoles of destructiveRoutes) {
      expect(deleteRoles).toEqual(
        expect.arrayContaining([UserRole.ADMIN, UserRole.PRINCIPAL]),
      );
      expect(deleteRoles).not.toContain(UserRole.DEPUTY_ACADEMICS);
      expect(deleteRoles).not.toContain(UserRole.DIRECTOR_OF_STUDIES);
    }
  });
});
