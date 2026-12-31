import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { OperationDecisionReadController } from './operation-decision-read.controller';
import { OperationDecisionReadService } from './operation-decision-read.service';
import { OperationDecisionController } from './operation-decision.controller';
import { OperationDecisionService } from './operation-decision.service';

@Module({
  imports: [PrismaModule],
  controllers: [OperationDecisionReadController, OperationDecisionController],
  providers: [OperationDecisionReadService, OperationDecisionService],
})
export class OperationDecisionModule {}
