import { ForbiddenException } from '@nestjs/common';
import {
  assertCourseMaterialOwner,
  PRIVILEGED_MATERIAL_ROLES,
} from './course-material-ownership.helper';

// Round-16 regression: object-level authz on course-material mutations
// (delete / publish / detach-file). Before this guard a plain teacher could
// hard-delete or unpublish ANOTHER teacher's material via the LMS or academic
// route. A plain teacher may only touch a material they uploaded.
describe('assertCourseMaterialOwner', () => {
  it('throws Forbidden when a plain teacher targets someone else’s material', () => {
    expect(() =>
      assertCourseMaterialOwner('owner-teacher', 'other-teacher', ['teacher']),
    ).toThrow(ForbiddenException);
  });

  it('allows the uploader to act on their own material', () => {
    expect(() =>
      assertCourseMaterialOwner('me', 'me', ['teacher']),
    ).not.toThrow();
  });

  it.each(PRIVILEGED_MATERIAL_ROLES)(
    'allows a privileged %s to act on any material',
    (role) => {
      expect(() =>
        assertCourseMaterialOwner('someone-else', 'admin-user', [role]),
      ).not.toThrow();
    },
  );

  it('is a no-op when userId is unknown (read paths pass nothing)', () => {
    expect(() =>
      assertCourseMaterialOwner('owner', undefined, undefined),
    ).not.toThrow();
  });

  it('treats a null uploaded_by as non-owner for a plain teacher', () => {
    expect(() =>
      assertCourseMaterialOwner(null, 'teacher-1', ['teacher']),
    ).toThrow(ForbiddenException);
  });
});
