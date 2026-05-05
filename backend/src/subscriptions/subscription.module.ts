import { Module } from '@nestjs/common';
import { SubscriptionService } from './subscription.service';
import { SubscriptionStatusService } from './subscription-status.service';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationModule } from '../notifications/notification.module';

/**
 * SubscriptionModule — subscription lifecycle management.
 *
 * Note: RedisModule is @Global so it does not need to be imported here.
 */
@Module({
  imports: [PrismaModule, NotificationModule],
  providers: [
    SubscriptionService,
    SubscriptionStatusService,
    SubscriptionLifecycleService,
  ],
  exports: [SubscriptionService],
})
export class SubscriptionModule {}
