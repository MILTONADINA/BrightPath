import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { recordLibraryLoss } from './library-loss.helper';
import { reviewLibraryLoss } from './library-loss-review.helper';
import { correctLibraryLoss } from './library-loss-correction.helper';
import {
  CorrectLossDto,
  ReviewLossDto,
  RecordLossDto,
} from './dto/library-loss.dto';

/**
 * US-23.7 / BP-LIBRARY-LOSS-001 (FR-018). Records and reviews lost or damaged
 * copies as versioned custody facts. The transaction rules live in the helpers.
 */
@Injectable()
export class LibraryLossesService {
  constructor(private prisma: PrismaService) {}

  async record(data: RecordLossDto, tenantId: string, actorUserId: string) {
    return recordLibraryLoss(this.prisma, {
      tenantId,
      actorUserId,
      copyId: data.copy_id,
      kind: data.kind,
      expectedVersion: data.expected_version,
      borrowingId: data.loan_id,
      note: data.note,
      intentId: data.intent_id,
    });
  }

  async review(
    lossId: string,
    data: ReviewLossDto,
    tenantId: string,
    actorUserId: string,
  ) {
    return reviewLibraryLoss(this.prisma, {
      tenantId,
      actorUserId,
      lossId,
      decision: data.decision,
      intentId: data.intent_id,
    });
  }

  async correct(
    lossId: string,
    data: CorrectLossDto,
    tenantId: string,
    actorUserId: string,
  ) {
    return correctLibraryLoss(this.prisma, {
      tenantId,
      actorUserId,
      lossId,
      baseVersion: data.base_version,
      kind: data.kind,
      reason: data.reason,
      intentId: data.intent_id,
    });
  }
}
