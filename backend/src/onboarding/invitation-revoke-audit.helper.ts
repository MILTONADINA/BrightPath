import { Prisma } from '@prisma/client';

/**
 * FR-010 / SC-005: a revocation audit row records invitation id, actor,
 * school, intended grant, time (created_at) and reason class ONLY. It never
 * carries the invitee address, display name, username or token. The allow-list
 * below is the enforcement point: any other key is dropped before the write.
 */
export const INVITATION_REVOKE_AUDIT_KEYS = [
  'invitation_id',
  'intended_grant',
  'reason_class',
  'base_version',
  'outcome',
] as const;

export type InvitationRevokeAuditOutcome =
  | 'revoked'
  | 'noop_expired'
  | 'noop_not_pending'
  | 'refused';

export interface InvitationRevokeAuditEntry {
  tenantId: string;
  organizationId: string | null;
  actorId: string;
  invitationId: string;
  intendedGrant: string;
  reasonClass: string;
  baseVersion: string;
  outcome: InvitationRevokeAuditOutcome;
}

export function invitationRevokeAuditChanges(
  entry: InvitationRevokeAuditEntry,
): Record<(typeof INVITATION_REVOKE_AUDIT_KEYS)[number], string> {
  return {
    invitation_id: entry.invitationId,
    intended_grant: entry.intendedGrant,
    reason_class: entry.reasonClass,
    base_version: entry.baseVersion,
    outcome: entry.outcome,
  };
}

export async function writeInvitationRevokeAudit(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  entry: InvitationRevokeAuditEntry,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: entry.tenantId,
      school_id: entry.organizationId,
      user_id: entry.actorId,
      action:
        entry.outcome === 'revoked'
          ? 'invitation.revoked'
          : 'invitation.revoke_noop',
      resource_type: 'invitation',
      resource_id: entry.invitationId,
      status: entry.outcome === 'revoked' ? 'success' : 'noop',
      changes: invitationRevokeAuditChanges(entry),
    },
  });
}

/** Log line for revoke outcomes: invitation id and failure class only. */
export function invitationRevokeLogLine(
  invitationId: string,
  outcome: InvitationRevokeAuditOutcome,
): string {
  return `invitation revoke invitation_id=${invitationId} result=${outcome}`;
}
