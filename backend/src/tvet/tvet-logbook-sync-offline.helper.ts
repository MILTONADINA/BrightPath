import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TvetPlacementLogSyncEntryDto } from './dto/logbook-sync.dto';
import {
  assertPlacementCapability,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';
import { logPlacementDenial } from './tvet-placement-conflict.helper';
import { PlacementOfflineBoundsSource } from './tvet-logbook-sync-bounds';
import {
  canonicalSyncContent,
  PlacementLogSyncContent,
} from './tvet-logbook-sync.helper';

function exceeded(bound: string): DomainException {
  logPlacementDenial(
    'placement.log.sync.offline',
    ErrorCode.PLACEMENT_OFFLINE_BOUND_EXCEEDED,
  );
  return new DomainException(
    ErrorCode.PLACEMENT_OFFLINE_BOUND_EXCEEDED,
    'This offline entry is outside the approved offline bounds and was not saved',
    { bound },
  );
}

/**
 * feature-92 FR-014 / open question 4: offline-origin acceptance is disabled
 * by default. An online-origin entry passes. An offline-origin entry needs
 * (1) the deny-by-default capability placement.log.offline_accept for the
 * learner in the placement's leaf school (OWNER-GRANT-001) and (2) approved
 * bounds from the profile; with no approved bounds it is refused with
 * PLACEMENT.OFFLINE.BOUNDS_UNDECIDED. No bound value is invented here. A
 * refusal writes nothing, so the client keeps the entry and shows it as not
 * saved.
 */
export async function assertOfflineOriginAccepted(
  prisma: PrismaService,
  grants: PlacementGrantSource,
  boundsSource: PlacementOfflineBoundsSource,
  args: {
    tenantId: string;
    organizationId: string;
    placementId: string;
    actorId: string;
    input: TvetPlacementLogSyncEntryDto;
    content: PlacementLogSyncContent;
  },
): Promise<void> {
  const { tenantId, organizationId, placementId, actorId, input } = args;
  if (input.origin === 'online') return;
  await assertPlacementCapability(
    grants,
    { tenantId, actorId, organizationId },
    'placement.log.offline_accept',
  );
  const bounds = await boundsSource.bounds({
    tenantId,
    organizationId,
    placementId,
  });
  if (!bounds) {
    logPlacementDenial(
      'placement.log.sync.offline',
      ErrorCode.PLACEMENT_OFFLINE_BOUNDS_UNDECIDED,
    );
    throw new DomainException(
      ErrorCode.PLACEMENT_OFFLINE_BOUNDS_UNDECIDED,
      'Offline log authoring has no approved bounds; the entry was not saved',
      { openQuestion: 'feature-92 OPEN question 4' },
    );
  }
  const bytes = Buffer.byteLength(canonicalSyncContent(args.content), 'utf8');
  if (bytes > bounds.maxContentBytes) throw exceeded('content_bytes');
  if (!input.client_authored_at) throw exceeded('authored_time_missing');
  const ageSeconds =
    (Date.now() - new Date(input.client_authored_at).getTime()) / 1000;
  if (ageSeconds > bounds.maxEntryAgeSeconds) throw exceeded('entry_age');
  const accepted = await prisma.placement_log_sync_records.count({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      placement_id: placementId,
      author_id: actorId,
      device_id: input.device_id,
      origin: 'offline',
    },
  });
  if (accepted >= bounds.maxEntriesPerDevice) throw exceeded('device_entries');
}
