import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  assertSameRecordIntent,
  isUniqueViolation,
} from '../record-boundary-common.helper';
import type { RecordBoundariesMessageSnapshotDto } from './dto/record-boundaries-messages-response.dto';
import {
  findSnapshotByIntent,
  SNAPSHOT_SELECT,
  toSnapshotView,
  type SnapshotRow,
} from './message-audience-snapshot.helper';
import type { RecordBoundariesMessageDispatchService } from './record-boundaries-message-dispatch.service';

export interface AcceptIntent {
  tenantId: string;
  organizationId: string;
  intentId: string;
  digest: string;
}

/**
 * One accepted message per intent (FR-026 "duplicate dispatch resumes the same
 * operation", FR-027 "duplicate or lost send"). A replay with the same digest
 * returns the stored snapshot and resumes its pending dispatch; a different
 * digest, or the same intent used elsewhere, is refused. A concurrent first send
 * that loses the unique race converges on the winner's snapshot.
 */
export async function acceptOrReplay(
  prisma: PrismaService,
  dispatcher: RecordBoundariesMessageDispatchService,
  intent: AcceptIntent,
  accept: () => Promise<SnapshotRow>,
): Promise<RecordBoundariesMessageSnapshotDto> {
  const replay = await findSnapshotByIntent(
    prisma,
    intent.tenantId,
    intent.organizationId,
    intent.intentId,
  );
  if (replay) return resumeReplay(prisma, dispatcher, replay, intent.digest);

  let accepted: SnapshotRow;
  try {
    accepted = await accept();
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const winner = await findSnapshotByIntent(
      prisma,
      intent.tenantId,
      intent.organizationId,
      intent.intentId,
    );
    if (!winner) {
      // The intent is bound to another school's message in this tenant.
      throw new DomainException(
        ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
        'This intent was already used for a different request. Start a new one.',
      );
    }
    return resumeReplay(prisma, dispatcher, winner, intent.digest);
  }
  await dispatcher.resume(accepted);
  return reload(prisma, accepted);
}

async function resumeReplay(
  prisma: PrismaService,
  dispatcher: RecordBoundariesMessageDispatchService,
  snapshot: SnapshotRow,
  digest: string,
): Promise<RecordBoundariesMessageSnapshotDto> {
  assertSameRecordIntent(snapshot.intent_digest, digest);
  await dispatcher.resume(snapshot);
  return reload(prisma, snapshot);
}

async function reload(
  prisma: PrismaService,
  snapshot: SnapshotRow,
): Promise<RecordBoundariesMessageSnapshotDto> {
  const current = await prisma.message_audience_snapshots.findFirst({
    where: {
      id: snapshot.id,
      tenant_id: snapshot.tenant_id,
      organization_id: snapshot.organization_id,
    },
    select: SNAPSHOT_SELECT,
  });
  return toSnapshotView(current ?? snapshot);
}
