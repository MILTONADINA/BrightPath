import { Module } from '@nestjs/common';
import { TransfersController } from './transfers.controller';
import { TransfersService } from './transfers.service';

/** BP-TRANSFER-INTERNAL-001: internal learner transfer between sibling leaf schools. */
@Module({
  controllers: [TransfersController],
  providers: [TransfersService],
})
export class RecordBoundariesTransfersModule {}
