import type { PrismaService } from '../prisma/prisma.service';
import type { InvitationAcceptSession } from './identity-invitation-accept.helper';

/** Only the authenticated consuming subject may learn about its own school grant. */
export async function invitationAlreadyAcceptedByCaller(
  prisma: PrismaService,
  row: {
    id: string;
    tenant_id: string;
    organization_id: string;
    consumed_by_subject: string | null;
    expires_at: Date;
  },
  session: InvitationAcceptSession,
): Promise<boolean> {
  if (
    row.consumed_by_subject !== session.subjectId ||
    session.tenantId !== row.tenant_id ||
    row.expires_at.getTime() <= session.now.getTime()
  )
    return false;
  try {
    const grant = await prisma.access_grants.findFirst({
      where: {
        tenant_id: row.tenant_id,
        organization_id: row.organization_id,
        scope_kind: 'SCHOOL',
        principal_id: session.subjectId,
        intent_id: row.id,
      },
      select: { id: true },
    });
    return grant !== null;
  } catch {
    // A failed ownership read never widens the public disclosure.
    return false;
  }
}
