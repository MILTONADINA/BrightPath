import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiHeader } from '@nestjs/swagger';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { AppRole } from '../auth/app-roles';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { DurableMutation } from '../common/durable-process/durable-mutation.decorator';
import { DurableProcessAdmissionGuard } from '../common/durable-process/durable-process-admission.guard';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import {
  ProviderCustodyAdmissionGuard,
  ProviderCustodyOperationTag,
} from '../integrations/provider-custody-admission.guard';

/**
 * OP-DEDUP-FILES. Feature 54 owns POST /files/reservations,
 * /files/reservations/:id/confirm, /files/:id/promote, /files/:id/attach and
 * GET /files/:id/content (its API table defines every one). Each was also
 * bound by a feature 15 (durable intake), feature 73 (quarantine lifecycle)
 * or feature 26 (proxy read) handler. These decorators put every route-level
 * refusal of the removed handler on the surviving feature 54 handler.
 *
 * The class is `@SkipRoles()`; a handler-level `false` re-enables RolesGuard
 * for exactly the routes that carried a role list.
 */
const enforceRoles = (...roles: AppRole[]) =>
  applyDecorators(SetMetadata(SKIP_ROLES_KEY, false), Roles(...roles));

/** Feature 15 intake roles: staff only; guardian/student surfaces stay disabled. */
const FILE_STAFF_ROLES = [
  UserRole.ADMIN,
  UserRole.TEACHER,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.BURSAR,
  UserRole.LIBRARIAN,
  UserRole.NURSE,
  UserRole.COUNSELOR,
  UserRole.HOD,
  UserRole.LECTURER,
];

/** Removed feature 15 reserve: durable admission, staff roles, intent-only replay key, never cached. */
export const DurableReserveRefusals = () =>
  applyDecorators(
    UseGuards(DurableProcessAdmissionGuard),
    enforceRoles(...FILE_STAFF_ROLES),
    SkipIdempotency(),
    DurableMutation('file.reserve', 'INTENT_ONLY'),
  );

/** Removed feature 15 confirm: durable admission, staff roles, intent + Idempotency-Key. */
export const DurableConfirmRefusals = () =>
  applyDecorators(
    UseGuards(DurableProcessAdmissionGuard),
    enforceRoles(...FILE_STAFF_ROLES),
    DurableMutation('file.confirm'),
  );

/** Removed feature 73 promote/attach: custody admission (disabled in every profile), roles, key. */
export const QuarantineLifecycleRefusals = () =>
  applyDecorators(
    UseGuards(ProviderCustodyAdmissionGuard),
    ProviderCustodyOperationTag('files.quarantine_lifecycle'),
    enforceRoles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN),
    ApiHeader({ name: 'Idempotency-Key', required: true }),
  );

/** Removed feature 26 proxy read: its role list (the profile/authority checks run in the handler). */
export const ProxyReadRoleRefusal = () =>
  enforceRoles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.BURSAR,
    UserRole.LIBRARIAN,
    UserRole.NURSE,
    UserRole.COUNSELOR,
    UserRole.HOD,
    UserRole.LECTURER,
  );
