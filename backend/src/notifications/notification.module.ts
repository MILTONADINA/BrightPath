import { Module } from '@nestjs/common';
import { NotificationService } from './notification.service';
import { NotificationController } from './notification.controller';
import { QueueModule } from '../queues/queue.module';
import { RedisModule } from '../redis/redis.module';

@Module({
  imports: [QueueModule, RedisModule],
  providers: [NotificationService],
  controllers: [NotificationController],
  exports: [NotificationService],
})
export class NotificationModule {}
