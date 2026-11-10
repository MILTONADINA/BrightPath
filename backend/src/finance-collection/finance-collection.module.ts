import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { FinanceCollectionCapabilityGuard } from './finance-collection-capability.guard';
import { FinanceCollectionCapabilityService } from './finance-collection-capability.service';
import { FinanceDisputeController } from './finance-dispute.controller';
import { FinanceDisputeService } from './finance-dispute.service';
import { FinanceWaiverController } from './finance-waiver.controller';
import { FinanceWaiverService } from './finance-waiver.service';

/** feature-19 finance-collection adjustments (waivers, disputes). */
@Module({
  imports: [PrismaModule],
  controllers: [FinanceWaiverController, FinanceDisputeController],
  providers: [
    FinanceCollectionCapabilityService,
    FinanceCollectionCapabilityGuard,
    FinanceWaiverService,
    FinanceDisputeService,
  ],
})
export class FinanceCollectionModule {}
