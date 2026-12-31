import { Module } from '@nestjs/common';
import { SubscriptionService } from './subscription.service';
import { SubscriptionStatusService } from './subscription-status.service';
import { TenancyLifecycleModule } from '../tenancy-lifecycle/tenancy-lifecycle.module';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';
import { SubscriptionCronController } from './subscription-cron.controller';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationModule } from '../notifications/notification.module';
import { OrganizationModule } from '../organization/organization.module';

/**
 * SubscriptionModule — subscription lifecycle management.
 */
@Module({
  imports: [
    PrismaModule,
    NotificationModule,
    OrganizationModule,
    TenancyLifecycleModule,
  ],
  controllers: [SubscriptionCronController],
  providers: [
    SubscriptionService,
    SubscriptionStatusService,
    SubscriptionLifecycleService,
    CronSecretGuard,
  ],
  exports: [SubscriptionService],
})
export class SubscriptionModule {}
