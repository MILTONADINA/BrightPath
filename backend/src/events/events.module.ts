import { ConfigService } from '@nestjs/config';
import { Module } from '@nestjs/common';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { EventFeedCursorService } from './event-feed-cursor.service';
import { EventsCronController } from './events-cron.controller';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';

@Module({
  imports: [PrismaModule],
  controllers: [EventsController, EventsCronController],
  providers: [
    EventsService,
    {
      provide: EventFeedCursorService,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new EventFeedCursorService(
          new ConfigService({
            // FR-005 / O-26-1: the dedicated cursor MAC key wins; the provider
            // JWT secret is only a fallback until every environment sets it.
            SUPABASE_JWT_SECRET:
              config.get<string>('EVENT_FEED_CURSOR_SECRET') ??
              config.get<string>('SUPABASE_JWT_SECRET'),
          }),
        ),
    },
    CronSecretGuard,
  ],
  exports: [EventsService],
})
export class EventsModule {}
