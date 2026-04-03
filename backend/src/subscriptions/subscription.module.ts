import { Module } from '@nestjs/common';
import { SubscriptionService } from './subscription.service';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationModule } from '../notifications/notification.module';

/**
 * SubscriptionModule — subscription lifecycle management.
 *
 * Provides:
 * - SubscriptionService: status checks, dunning cron, cache invalidation
 *
 * Note: RedisModule is @Global so it does not need to be imported here.
 */
@Module({
  imports: [PrismaModule, NotificationModule],
  providers: [SubscriptionService],
  exports: [SubscriptionService],
})
export class SubscriptionModule {}
