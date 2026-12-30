import type { ApiOperationOptions, ApiResponseOptions } from '@nestjs/swagger';
import {
  PrincipalCapabilitiesExitChecklistDto,
  PrincipalCapabilitiesExitPageDto,
} from './dto/principal-capabilities.dto';
import {
  PrincipalComposerOptionsView,
  PrincipalCustomRoleView,
  PrincipalExitScheduleView,
  PrincipalPermissionCheckView,
} from './dto/principal-access-response.dto';

/** Swagger decorator arguments of PrincipalAccessController. */
export const CHECK_OPERATION: ApiOperationOptions = {
  summary:
    'Explain the caller own access to one operation (grant id or reason)',
};
export const CHECK_200: ApiResponseOptions = {
  status: 200,
  type: PrincipalPermissionCheckView,
  description: 'allowed with grant id, or denied with a reason code',
};
export const COMPOSER_OPTIONS_OPERATION: ApiOperationOptions = {
  summary:
    'Operations the caller may delegate into a custom role at one school',
};
export const COMPOSER_OPTIONS_200: ApiResponseOptions = {
  status: 200,
  type: PrincipalComposerOptionsView,
  description: 'Exact scope and delegable operations only',
};
export const COMPOSER_OPTIONS_404: ApiResponseOptions = {
  status: 404,
  description: 'Operation disabled',
};
export const COMPOSE_OPERATION: ApiOperationOptions = {
  summary: 'Compose a custom role that keeps every restriction (post-V1)',
};
export const COMPOSE_201: ApiResponseOptions = {
  status: 201,
  type: PrincipalCustomRoleView,
  description: 'Composed role',
};
export const COMPOSE_422: ApiResponseOptions = {
  status: 422,
  description: 'Operation not delegable',
};
export const SCHEDULE_EXIT_OPERATION: ApiOperationOptions = {
  summary: 'Schedule a staff exit fence of grants and sessions at a boundary',
};
export const SCHEDULE_EXIT_201: ApiResponseOptions = {
  status: 201,
  type: PrincipalExitScheduleView,
  description: 'Fence with one state per work item',
};
export const LIST_EXITS_OPERATION: ApiOperationOptions = {
  summary:
    'List exit checklists at one school (keyset, default 25, at most 100)',
};
export const LIST_EXITS_200: ApiResponseOptions = {
  status: 200,
  type: PrincipalCapabilitiesExitPageDto,
  description: 'One page; each exit carries every work item state',
};
export const READ_EXIT_OPERATION: ApiOperationOptions = {
  summary:
    'One exit checklist: grants, sessions, assets, handover, retention, payroll recovery',
};
export const READ_EXIT_200: ApiResponseOptions = {
  status: 200,
  type: PrincipalCapabilitiesExitChecklistDto,
  description: 'Each work item with its own state',
};
export const READ_EXIT_404: ApiResponseOptions = {
  status: 404,
  description: 'Not found in the caller school (non-disclosing)',
};
