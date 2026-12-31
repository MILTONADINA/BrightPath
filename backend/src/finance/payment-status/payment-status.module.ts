import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { PaymentStatusController } from './payment-status.controller';
import { PaymentStatusService } from './payment-status.service';

@Module({
  imports: [PrismaModule],
  controllers: [PaymentStatusController],
  providers: [PaymentStatusService],
})
export class PaymentStatusModule {}
