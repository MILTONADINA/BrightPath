/** Every request of this feature comes from the generated operation table; paths are relative to the /api/v1 BFF base. */
import { API_OPERATIONS } from '@brightpath/shared/api';

const relative = (operation: { path: string }) => operation.path.replace(/^\/api\/v1/, '');

export const ENROLMENT_PATHS = {
  authorizePrerequisite: relative(API_OPERATIONS.EnrolmentPrerequisiteController_authorize),
  createMembership: relative(API_OPERATIONS.EnrolmentCreateController_create),
  listLearners: relative(API_OPERATIONS.StudentsController_findAll),
  listClasses: relative(API_OPERATIONS.AcademicCohortVersionController_list),
} as const;
