import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { SubscriptionPolicyController } from './subscription-policy.controller';
import { SubscriptionPolicyService } from './subscription-policy.service';

@Module({
  imports: [PrismaModule],
  controllers: [SubscriptionPolicyController],
  providers: [SubscriptionPolicyService],
})
export class SubscriptionPolicyModule {}
