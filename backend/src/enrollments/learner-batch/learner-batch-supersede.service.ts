import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { runEnrollmentSerializableTransaction } from '../enrollment-serializable-transaction';
import type { Feature96LearnerBatchSupersedeDto } from './dto/learner-batch-actions.dto';
import {
  loadScopedLearnerBatch,
  type LearnerBatchActor,
} from './learner-batch-scope.helper';
import {
  appendLearnerBatchSupersession,
  toSupersession,
} from './learner-batch-supersede.helper';
import { idempotencyMismatch } from './learner-batch-create.helper';

/**
 * FR-005 correction / exception / appeal on a batch item: an append-only,
 * reasoned superseding outcome, idempotent by `intent_id`.
 */
@Injectable()
export class LearnerBatchSupersedeService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => AuditService))
    private readonly auditService: AuditService,
  ) {}

  async supersede(
    actor: LearnerBatchActor,
    batchId: string,
    itemIndex: number,
    dto: Feature96LearnerBatchSupersedeDto,
  ) {
    const batch = await loadScopedLearnerBatch(this.prisma, actor, batchId);
    const replay = await this.prisma.learner_batch_item_supersessions.findFirst(
      {
        where: {
          tenant_id: actor.tenantId,
          organization_id: batch.organization_id,
          intent_id: dto.intent_id,
        },
      },
    );
    if (replay) {
      const same =
        replay.batch_id === batch.id &&
        replay.item_index === itemIndex &&
        replay.kind === dto.kind &&
        replay.reason_class === dto.reason_class &&
        replay.outcome === dto.outcome;
      if (!same) throw idempotencyMismatch();
      return toSupersession(replay);
    }
    return runEnrollmentSerializableTransaction(this.prisma, (tx) =>
      appendLearnerBatchSupersession(
        tx,
        this.auditService,
        actor,
        batch,
        itemIndex,
        dto,
      ),
    );
  }
}
