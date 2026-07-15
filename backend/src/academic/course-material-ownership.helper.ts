import { ForbiddenException } from '@nestjs/common';

// Roles that may mutate/delete ANY course material; a plain teacher may only
// touch a material THEY uploaded (deletes are HARD/irreversible).
export const PRIVILEGED_MATERIAL_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'owner',
  'hod',
];

/**
 * Object-level authorization for course-material mutations (delete, publish,
 * detach-file). A plain teacher may only act on a material they uploaded;
 * privileged roles bypass. Shared by BOTH the academic and LMS controllers that
 * operate on the same course_materials table so the guard can't be bypassed via
 * a sibling route.
 */
export function assertCourseMaterialOwner(
  uploadedBy: string | null | undefined,
  userId?: string,
  roles?: string[],
): void {
  const privileged = (roles ?? []).some((r) =>
    PRIVILEGED_MATERIAL_ROLES.includes(r),
  );
  if (userId && !privileged && uploadedBy !== userId) {
    throw new ForbiddenException(
      'You can only modify a course material you uploaded',
    );
  }
}
