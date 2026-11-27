import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  TvetPlacementLogPageQueryDto,
  TvetPlacementLogSyncEntryDto,
} from './dto/logbook-sync.dto';
import { AttachmentOwnershipContext } from './tvet-attachments.helpers';
import { PlacementOfflineBoundsSource } from './tvet-logbook-sync-bounds';
import { listLearnerDeviceAcks } from './tvet-logbook-sync-read.helper';
import { syncPlacementLogEntry } from './tvet-logbook-sync-write.helper';
import { PlacementGrantSource } from './tvet-placement-capability.guard';

/**
 * feature-92 FR-014 / US-92.7: learner log-entry sync with stable identity,
 * device/sequence provenance and server digest/time; duplicate submits return
 * the stored version, divergent or out-of-order submits are typed conflicts.
 */
@Injectable()
export class TvetLogbookSyncService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly grants: PlacementGrantSource,
    private readonly bounds: PlacementOfflineBoundsSource,
  ) {}

  sync(
    attachmentId: string,
    ctx: AttachmentOwnershipContext,
    input: TvetPlacementLogSyncEntryDto,
  ) {
    return syncPlacementLogEntry(
      {
        prisma: this.prisma,
        audit: this.audit,
        grants: this.grants,
        bounds: this.bounds,
      },
      { attachmentId, ctx, input },
    );
  }

  deviceAcks(
    attachmentId: string,
    ctx: AttachmentOwnershipContext,
    query: TvetPlacementLogPageQueryDto,
  ) {
    return listLearnerDeviceAcks(this.prisma, ctx, attachmentId, query);
  }
}
