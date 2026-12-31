import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { OperationDecisionController } from './operation-decision.controller';
import { OperationDecisionService } from './operation-decision.service';

@Module({
  imports: [PrismaModule],
  controllers: [OperationDecisionController],
  providers: [OperationDecisionService],
})
export class OperationDecisionModule {}
