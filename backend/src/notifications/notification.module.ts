import { Module } from '@nestjs/common';
import { NotificationService } from './notification.service';
import { NotificationPushService } from './notification-push.service';
import { NotificationDeliveryService } from './notification-delivery.service';
import { NotificationPreferencesService } from './notification-preferences.service';
import { NotificationRecordsService } from './notification-records.service';
import { NotificationTriggersService } from './notification-triggers.service';
import { NotificationDeviceTokensService } from './notification-device-tokens.service';
import { NotificationController } from './notification.controller';
import { NotificationBroadcastController } from './notification-broadcast.controller';
import { NotificationPreferencesController } from './notification-preferences.controller';
import { RedisModule } from '../redis/redis.module';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [RedisModule, PrismaModule],
  providers: [
    NotificationService,
    NotificationPushService,
    NotificationDeliveryService,
    NotificationPreferencesService,
    NotificationRecordsService,
    NotificationTriggersService,
    NotificationDeviceTokensService,
  ],
  controllers: [
    NotificationController,
    NotificationBroadcastController,
    NotificationPreferencesController,
  ],
  exports: [NotificationService],
})
export class NotificationModule {}
