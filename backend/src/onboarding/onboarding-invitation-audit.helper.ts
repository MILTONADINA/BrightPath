import { pgSqlState } from '../common/pg-error.util';

/** The one delegate this helper writes through; narrowed so fixtures need no cast. */
export interface InvitationAuditPrisma {
  audit_logs: {
    create(args: { data: Record<string, unknown> }): Promise<unknown>;
  };
}

interface InvitationAcceptanceAuditArgs {
  auditUserId: string | null;
  acceptedRole: string;
  organizationId: string | null;
  invitation: {
    id: string;
    tenant_id: string;
    school_id?: string | null;
    invited_by: string;
  };
}

function acceptanceAuditData(args: InvitationAcceptanceAuditArgs) {
  return {
    user_id: args.auditUserId,
    action: 'invitation_accepted',
    resource_type: 'invitation',
    resource_id: args.invitation.id,
    // The school the accepted role was granted in (the role row's
    // organization), never the invitation's school column: the two can
    // differ, and an organization_id-only invitation has no school column.
    school_id: args.organizationId,
    status: 'success',
    changes: {
      role: args.acceptedRole,
      invited_by: args.invitation.invited_by,
      tenant_id: args.invitation.tenant_id,
      organization_id: args.organizationId,
    },
    tenant_id: args.invitation.tenant_id,
  };
}

/**
 * INV-CONC-002: the acceptance audit is written inside the identity transaction.
 * A failed write rejects, so the role grant rolls back and the caller is never
 * told the acceptance succeeded without its audit row.
 */
export async function writeInvitationAcceptanceAudit(
  tx: InvitationAuditPrisma,
  args: InvitationAcceptanceAuditArgs,
): Promise<void> {
  await tx.audit_logs.create({ data: acceptanceAuditData(args) });
}

/** Best-effort audit for callers outside the acceptance transaction. */
export async function recordInvitationAcceptanceAudit(
  prisma: InvitationAuditPrisma,
  logger: { warn(message: string): unknown },
  args: InvitationAcceptanceAuditArgs,
): Promise<void> {
  try {
    await prisma.audit_logs.create({ data: acceptanceAuditData(args) });
  } catch (error) {
    // R71-12: audit-trail gaps must be visible, not silently dropped.
    // onboarding-3 (INV-SEC-005): log the failure class, never the raw error
    // text, which can carry tenant_id and user_id values.
    const failure =
      pgSqlState(error) ?? (error instanceof Error ? error.name : 'unknown');
    logger.warn(
      `audit_logs write failed for accepted invitation ${args.invitation.id}: ${failure}`,
    );
  }
}
