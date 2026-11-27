import { Module } from '@nestjs/common';
import { TransfersService } from './transfers.service';

/**
 * BP-TRANSFER-INTERNAL-001: internal learner transfer between sibling leaf
 * schools. Its former `/transfers` controller duplicated the feature 22 saga
 * routes (Express served only one); feature 22 owns `/transfers`, and the
 * surviving handlers keep this module's role grant, release-profile and
 * independent-decision refusals (learner-membership/transfer-route-merge.guard.ts).
 */
@Module({
  providers: [TransfersService],
})
export class RecordBoundariesTransfersModule {}
