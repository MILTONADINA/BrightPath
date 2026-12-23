import { findBlockedRecipientIds } from '../../communication/user-block-rules.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import type { RevalidationTarget } from './message-audience-revalidate.helper';

/**
 * A user block in either direction stops an accepted direct message at dispatch
 * and at read (feature 31 FR-027/FR-028; feature 9 FR-001 "new delivery stops").
 * The send path is not routed through this: it refuses a blocked pair with its
 * own code inside the accepting transaction (resolveBlockSuppression). A class
 * audience is returned unchanged.
 */
export async function withoutBlockedRecipients(
  prisma: PrismaService,
  snapshot: RevalidationTarget,
  recipients: Set<string>,
): Promise<Set<string>> {
  if (snapshot.kind !== 'direct') return recipients;
  const blocked = await findBlockedRecipientIds(
    prisma,
    snapshot.tenant_id,
    snapshot.sender_user_id,
    [...recipients],
  );
  return new Set([...recipients].filter((id) => !blocked.has(id)));
}
