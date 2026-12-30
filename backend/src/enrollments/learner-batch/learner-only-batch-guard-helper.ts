import { BadRequestException, ConflictException } from '@nestjs/common';
import {
  LEARNER_BATCH_CONTRACT_VERSION,
  LEARNER_BATCH_MAX_ITEMS,
} from './learner-batch.constants';

export function assertLearnerBatchBound(count: number): void {
  if (count < 1 || count > LEARNER_BATCH_MAX_ITEMS) {
    throw new BadRequestException(
      'A learner batch must contain 1 to 1,500 items',
    );
  }
}

/** Never silently reinterpret pending composite intents as learner-only intents. */
export function assertLearnerOnlyContract(version: number): void {
  if (version !== LEARNER_BATCH_CONTRACT_VERSION) {
    throw new ConflictException({
      code: 'ENROLMENT.BATCH.NOT_COMMITTABLE',
      message:
        'Legacy composite batch: retain its outcomes and validate a new learner-only intent',
    });
  }
}
