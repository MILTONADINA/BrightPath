import { PrismaService } from '../prisma/prisma.service';
import { revokedRelationshipCounterparts } from './conversation-relationship-current.helper';
import type { MessageRow } from './messages-inbox-query.helper';

/**
 * FR-028 for inbox search (BP-BLUEPRINT-0284-R01-AC-001). A received message is
 * kept only while its sender is still allowed; a sent message keeps only the
 * recipient rows still allowed and disappears when none remain. The caller sees
 * a plain list: no total, no "n hidden" marker.
 */
export async function currentlyAllowedSearchRows(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  rows: readonly MessageRow[],
): Promise<MessageRow[]> {
  const counterparts = new Set<string>();
  for (const row of rows) {
    if (row.sender_id !== userId) counterparts.add(row.sender_id);
    else
      row.message_recipients.forEach((r) => counterparts.add(r.recipient_id));
  }
  const revoked = await revokedRelationshipCounterparts(
    prisma,
    tenantId,
    userId,
    [...counterparts],
  );
  if (revoked.size === 0) return [...rows];
  const allowed: MessageRow[] = [];
  for (const row of rows) {
    if (row.sender_id !== userId) {
      if (!revoked.has(row.sender_id)) allowed.push(row);
      continue;
    }
    const recipients = row.message_recipients.filter(
      (r) => !revoked.has(r.recipient_id),
    );
    if (recipients.length || row.message_recipients.length === 0)
      allowed.push({ ...row, message_recipients: recipients });
  }
  return allowed;
}
