import type {
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
  ApiResponseOptions,
} from '@nestjs/swagger';
import { RecordBoundaryAssignmentViewDto } from './dto/record-boundary-assignment.dto';
import { RecordBoundaryAssignmentPageDto } from './dto/academic-version-page-response.dto';

/** Swagger decorator arguments of AcademicAssignmentVersionController. */
const CONFLICTS =
  'ACADEMIC_VERSION_STALE, ACADEMIC_VERSION_INTENT_REUSED, ACADEMIC_ASSIGNMENT_OVERLAP or ACADEMIC_ASSIGNMENT_EMPLOYMENT_STALE';

export const PUBLISH_OPERATION: ApiOperationOptions = {
  summary:
    'Assign a staff member to a subject and cohort (idempotent by intent_id)',
};
export const PUBLISH_CREATED: ApiResponseOptions = {
  status: 201,
  type: RecordBoundaryAssignmentViewDto,
};
export const PUBLISH_CONFLICT: ApiResponseOptions = {
  status: 409,
  description: CONFLICTS,
};
export const PUBLISH_NOT_FOUND: ApiResponseOptions = {
  status: 404,
  description: 'Staff member or cohort version not found at this school',
};

export const SUPERSEDE_OPERATION: ApiOperationOptions = {
  summary: 'Supersede the reviewed version of one assignment',
};
export const SUPERSEDE_CREATED: ApiResponseOptions = {
  status: 201,
  type: RecordBoundaryAssignmentViewDto,
};
export const SUPERSEDE_CONFLICT: ApiResponseOptions = {
  status: 409,
  description: CONFLICTS,
};

export const END_OPERATION: ApiOperationOptions = {
  summary: 'End an assignment from a day on (appends a version)',
};
export const END_CREATED: ApiResponseOptions = {
  status: 201,
  type: RecordBoundaryAssignmentViewDto,
};
export const END_CONFLICT: ApiResponseOptions = {
  status: 409,
  description: CONFLICTS,
};
export const END_RANGE_INVALID: ApiResponseOptions = {
  status: 422,
  description: 'ACADEMIC_ASSIGNMENT_RANGE_INVALID',
};

export const LIST_OPERATION: ApiOperationOptions = {
  summary: 'Current assignments of this school (max 100 per page)',
};
export const LIST_OK: ApiResponseNoStatusOptions = {
  type: RecordBoundaryAssignmentPageDto,
  description: 'Cursor page of published assignment versions',
};

export const HISTORY_OPERATION: ApiOperationOptions = {
  summary: 'Every version of one assignment, newest first',
};
export const HISTORY_OK: ApiResponseNoStatusOptions = {
  type: [RecordBoundaryAssignmentViewDto],
};
