import { HttpException, Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { InvitationIssueContext } from './identity-invitation-issue.helper';

const logger = new Logger('InvitationDenialAudit');
type InvitationOperation = 'issue' | 'revoke' | 'reissue';

/**
 * Catalogue denial-audited-no-payload (BP-INVITATION-ISSUE/REVOKE-001).
 * Only the verified issuer context supplies attribution. No body, path id,
 * mailbox, token, intent, digest or exception payload enters this writer.
 * School/resource stay null: a denied target is not trusted audit scope.
 * Run outside the operation transaction so a rollback cannot erase the fact.
 * Unexpected failures/5xx are not misreported as policy denials; a failed audit
 * emits a fixed warning and never replaces the original refusal.
 */
export async function withInvitationDenialAudit<T>(
  prisma: Pick<PrismaService, 'audit_logs'>,
  ctx: Pick<InvitationIssueContext, 'tenantId' | 'actorUserId'>,
  operation: InvitationOperation,
  work: () => Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof HttpException) {
      const status = error.getStatus();
      if (status >= 400 && status < 500) {
        try {
          await prisma.audit_logs.create({
            data: {
              tenant_id: ctx.tenantId,
              user_id: ctx.actorUserId,
              school_id: null,
              resource_id: null,
              action: `identity.invitation.${operation}.denied`,
              resource_type: 'identity_invitation',
              status: 'denied',
              changes: {
                catalogue_operation_id: `identity.invitation.${operation}`,
                reason_class: 'request_refused',
                http_status: status,
              },
            },
          });
        } catch {
          logger.warn('Invitation denial audit write failed.');
        }
      }
    }
    throw error;
  }
}
