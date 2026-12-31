import { applyDecorators, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiGoneResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles, UserRole } from '../auth/roles.decorator';
import { OperatorPickerGuard } from './operator-picker.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { PlatformOperatorGrantGuard } from './platform-operator-grant.guard';

/**
 * Tenant lifecycle writes (feature 36): a live platform-operator grant read from
 * the grant store (INV-AUTHZ-044), never the role label alone, plus the existing
 * PLATFORM_ADMIN role gate. Kept out of the controller for its line cap.
 */
export const PlatformTenantLifecycle = () =>
  applyDecorators(
    UseGuards(PlatformOperatorGrantGuard),
    Roles(UserRole.PLATFORM_ADMIN),
  );

/** Picker reads replace only the label check, not session or live grant checks. */
export const OperatorPicker = () =>
  applyDecorators(
    SkipRoles(),
    UseGuards(PlatformOperatorGrantGuard, OperatorPickerGuard),
  );

export const ApiTenantCreatedDocs = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Create a tenant; its slug is reserved and confirmed as a slug claim (FR-024)',
    }),
    ApiResponse({
      status: 201,
      description: 'Tenant created with a confirmed slug claim',
    }),
    ApiConflictResponse({
      description: 'TENANT.SLUG.CONFLICT (uniform; no suffixing)',
    }),
    ApiGoneResponse({
      description:
        'PLATFORM.OPERATION.RETIRED: custom_domain binds only via domain claims',
    }),
  );

export const ApiDeleteTenantDocs = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Retired: decommission is a restriction (FR-022) or a deletion plan (FR-019/FR-020)',
    }),
    ApiGoneResponse({
      description:
        'PLATFORM.OPERATION.RETIRED; details.replacements names the operations',
    }),
  );

export const ApiTenantUpdatedOkDocs = () =>
  applyDecorators(
    ApiOperation({
      summary:
        'Update tenant name, tier or country (domain/status/slug are separate operations)',
    }),
    ApiResponse({ status: 200, description: 'Updated tenant row' }),
  );

/** Class-level Swagger contract shared by the platform admin controllers. */
export const PlatformAdminApi = () =>
  applyDecorators(
    ApiTags('Platform Admin'),
    ApiBearerAuth('supabase-jwt'),
    ApiUnauthorizedResponse({ description: 'Unauthorized' }),
    ApiForbiddenResponse({ description: 'Forbidden' }),
  );

/** Roles that may read the subscription plan list (unchanged from the controller). */
export const PlanReaders = () =>
  Roles(
    UserRole.SCHOOL_ADMIN,
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.PLATFORM_ADMIN,
  );
