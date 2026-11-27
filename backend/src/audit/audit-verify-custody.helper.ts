import { PrismaService } from '../prisma/prisma.service';
import {
  auditChainScope,
  type AuditCheckpointRef,
  type AuditVerification,
} from '../common/graph-security-audit-policy-helper';
import type { AuditCheckpointMirror } from './audit-checkpoint.port';
import { latestAuditCheckpoint, readChainHead } from './audit-chain.helper';

/** The mirrored copy of the latest checkpoint; a mismatch is a break. */
export async function independentAuditCheckpoint(
  prisma: PrismaService,
  mirror: AuditCheckpointMirror,
  tenantId: string,
): Promise<AuditCheckpointRef | null | 'MISMATCH'> {
  const local = await latestAuditCheckpoint(prisma, tenantId);
  if (!local) return null;
  const held = await mirror.get(local.chain_scope, local.through_sequence);
  if (!held) return 'MISMATCH';
  const parsed = JSON.parse(held) as Omit<AuditCheckpointRef, 'id'>;
  if (
    parsed.head_hash !== local.head_hash ||
    parsed.signature !== local.signature
  ) {
    return 'MISMATCH';
  }
  return { ...parsed, id: local.id };
}

/** After a verified cohort: the chain head against the independently held checkpoint. */
export async function verifyChainCustody(
  prisma: PrismaService,
  mirror: AuditCheckpointMirror,
  tenantId: string,
  result: AuditVerification,
) {
  const head = await readChainHead(prisma, tenantId);
  const cp = await independentAuditCheckpoint(prisma, mirror, tenantId);
  if (cp === 'MISMATCH') {
    return {
      status: 'BROKEN',
      break_class: 'CHECKPOINT_INVALID',
      sequence: null,
      index: null,
    } as const;
  }
  if (cp && cp.through_sequence > head.lastSequence) {
    return {
      status: 'BROKEN',
      break_class: 'ROLLBACK',
      sequence: head.lastSequence + 1,
      index: null,
    } as const;
  }
  return result;
}

/** The next bounded window of the scheduled pass, wrapping to the start. */
export async function nextScheduledWindow(
  prisma: PrismaService,
  tenantId: string,
) {
  const lastRun = await prisma.audit_verification_runs.findFirst({
    where: {
      chain_scope: auditChainScope(tenantId),
      tenant_id: tenantId,
      mode: 'SCHEDULED',
    },
    orderBy: { created_at: 'desc' },
    select: { through_sequence: true },
  });
  const head = await readChainHead(prisma, tenantId);
  const next = lastRun ? Number(lastRun.through_sequence) + 1 : 1;
  const from = next > head.lastSequence ? 1 : next;
  return { from, head };
}
