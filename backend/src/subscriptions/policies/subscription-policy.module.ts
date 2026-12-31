import { Module } from '@nestjs/common';
import { PlatformOperatorActsModule } from '../../platform/platform-operator-acts.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { SubscriptionPolicyController } from './subscription-policy.controller';
import { SubscriptionPolicyService } from './subscription-policy.service';

@Module({
  imports: [PrismaModule, PlatformOperatorActsModule],
  controllers: [SubscriptionPolicyController],
  providers: [SubscriptionPolicyService],
})
export class SubscriptionPolicyModule {}
