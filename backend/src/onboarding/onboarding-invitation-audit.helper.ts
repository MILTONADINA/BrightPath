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

/** Best-effort audit that runs only after the identity transaction commits. */
export async function recordInvitationAcceptanceAudit(
  prisma: InvitationAuditPrisma,
  logger: { warn(message: string): unknown },
  args: InvitationAcceptanceAuditArgs,
): Promise<void> {
  try {
    await prisma.audit_logs.create({
      data: {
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
      },
    });
  } catch (error) {
    // R71-12: audit-trail gaps must be visible, not silently dropped.
    logger.warn(
      `audit_logs write failed for accepted invitation ${args.invitation.id}: ${String(error)}`,
    );
  }
}
