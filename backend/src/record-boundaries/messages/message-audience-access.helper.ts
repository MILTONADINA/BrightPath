import {
  isRecordBoundaryGranted,
  RECORD_BOUNDARY_GRANTS,
  RECORD_BOUNDARY_OPERATIONS,
  RECORD_BOUNDARY_PROFILE_DENIED,
  type RecordBoundaryOperation,
} from '../../common/capabilities/record-boundaries.capabilities';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
  type ActorOrganizationScope,
  type UserRoleScopeReader,
} from '../../common/organization-scope.helper';
import type { MessageAudienceKind } from './record-boundaries-messages.constants';

const OPS = RECORD_BOUNDARY_OPERATIONS;

export const MESSAGE_SEND_OPERATION: Readonly<
  Record<MessageAudienceKind, RecordBoundaryOperation>
> = Object.freeze({
  class: OPS.MESSAGE_CLASS_SEND,
  direct: OPS.MESSAGE_DIRECT_SEND,
  group: OPS.MESSAGE_GROUP_SEND,
});

/** True when the active release profile admits the operation. */
export function isMessageOperationProfileAdmitted(
  operation: RecordBoundaryOperation,
): boolean {
  return !RECORD_BOUNDARY_PROFILE_DENIED.has(operation);
}

function notApproved(): DomainException {
  return new DomainException(
    ErrorCode.MESSAGE_AUDIENCE_NOT_APPROVED,
    'This messaging operation is not enabled for your school',
  );
}

/**
 * The first statement of every send service: the profile must admit the
 * operation and one of the caller's route roles must hold its grant. Both are
 * deny-by-default (OWNER-GRANT-001 undecided), so this refuses before any read.
 */
export function assertMessageSendAdmitted(
  operation: RecordBoundaryOperation,
  roles: readonly string[],
): void {
  if (!isMessageOperationProfileAdmitted(operation)) throw notApproved();
  if (!isRecordBoundaryGranted(operation, roles)) throw notApproved();
}

/**
 * The first statement of a recipient read: the profile must admit the kind's
 * send operation; a recipient needs no send grant to read what reached them.
 */
export function assertMessageReadAdmitted(kind: MessageAudienceKind): void {
  if (!isMessageOperationProfileAdmitted(MESSAGE_SEND_OPERATION[kind])) {
    throw notApproved();
  }
}

/**
 * Schools in which the caller's OWN granted role rows authorize the operation.
 * A row of an ungranted role never donates its school (row-by-row filtering).
 */
export async function resolveMessageSenderScope(
  prisma: UserRoleScopeReader,
  tenantId: string,
  actorId: string,
  operation: RecordBoundaryOperation,
): Promise<ActorOrganizationScope> {
  const rows = await resolveActorRoleRows(prisma, tenantId, actorId);
  const granted = roleRowsAuthorizingCapabilities(rows, [
    ...RECORD_BOUNDARY_GRANTS[operation],
  ]);
  return scopeFromRoleRows(granted);
}

/** Prisma `organization_id` predicate for a scope (never an implicit wildcard). */
export function organizationPredicate(
  scope: ActorOrganizationScope,
): { organization_id?: { in: string[] } } {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

export function senderNotAuthorized(): DomainException {
  return new DomainException(
    ErrorCode.MESSAGE_AUDIENCE_SENDER_NOT_AUTHORIZED,
    'You are not assigned to send to this audience',
  );
}
