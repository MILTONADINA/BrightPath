import { PrismaService } from '../prisma/prisma.service';
import {
  evaluateCommSendPermission,
  type CommSendVerdict,
} from '../communication/comm-send-permission.guard';
import { communicationMatrixRowsForChannel } from '../communication/comm-send-permission-channel.helper';

/**
 * FR-024: the legacy matrix only narrows a granted send (a configured deny,
 * requires_approval, daily_limit). Its unconfigured-role allowance is not a grant:
 * the capability check above has already decided whether the send is authorized.
 * Moved unchanged from ConversationSendPolicyService (receiver only).
 */
export async function conversationMatrixVerdict(
  prisma: PrismaService,
  tenantId: string,
  senderRoles: string[],
): Promise<CommSendVerdict> {
  const tenantRows = await prisma.communication_role_permissions.findMany({
    where: { tenant_id: tenantId },
    select: {
      role: true,
      channel: true,
      can_send: true,
      can_broadcast: true,
      requires_approval: true,
      daily_limit: true,
    },
    // prisma-scan-allow-unbounded: every tenant row is needed because legacy
    // channel spelling is canonicalized after the read.
  });
  return evaluateCommSendPermission(
    communicationMatrixRowsForChannel(tenantRows, 'in_app'),
    senderRoles,
    'send',
  );
}
