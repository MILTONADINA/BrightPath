import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TvetPlacementLogPageQueryDto } from './dto/logbook-sync.dto';
import { AttachmentOwnershipContext } from './tvet-attachments.helpers';
import { supervisorPlacementView } from './tvet-supervisor-view.helper';

/** feature-92 FR-014 / US-92.7: purpose-scoped read for the current supervisor of record. */
@Injectable()
export class TvetSupervisorViewService {
  constructor(private readonly prisma: PrismaService) {}

  view(
    placementId: string,
    ctx: AttachmentOwnershipContext,
    query: TvetPlacementLogPageQueryDto,
  ) {
    return supervisorPlacementView(this.prisma, ctx, placementId, query);
  }
}
