import type { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import type { PolicyCommand } from './policy-command.helper';

/** The canonical command has a fixed key order, so equal requests hash equally. */
export function requestDigest(request: Prisma.InputJsonObject): string {
  return createHash('sha256').update(JSON.stringify(request)).digest('hex');
}

/** The evidence of one event, in the order given. */
export function recordPolicyEvidence(
  tx: Prisma.TransactionClient,
  row: { id: string; tenant_id: string },
  evidence: PolicyCommand['evidence'],
) {
  return tx.research_policy_evidence.createMany({
    data: evidence.map((item, position) => ({
      tenant_id: row.tenant_id,
      event_id: row.id,
      position,
      reference: item.reference,
      provenance: item.provenance,
    })),
  });
}
