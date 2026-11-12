import { ConfigService } from '@nestjs/config';
import { Module } from '@nestjs/common';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { EventFeedCursorService } from './event-feed-cursor.service';
import { EventsCronController } from './events-cron.controller';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';

/**
 * FR-005 / O-26-1: the cursor MAC key comes only from the dedicated
 * EVENT_FEED_CURSOR_SECRET. The provider JWT secret is never read here and no
 * default is invented: a missing key leaves the cursor service without key
 * material, so its constructor refuses and the module fails closed.
 */
export function eventFeedCursorKeyConfig(config: ConfigService): ConfigService {
  const raw = config.get<string>('EVENT_FEED_CURSOR_SECRET');
  const secret = typeof raw === 'string' && raw.length > 0 ? raw : undefined;
  // A closed reader, not `new ConfigService(...)`: ConfigService.get falls
  // back to process.env, which would silently resurrect SUPABASE_JWT_SECRET.
  // EventFeedCursorService reads its root under the constructor-config name
  // below; the only value it can ever see is the dedicated cursor secret.
  const reader = {
    get: (name: string): string | undefined =>
      name === 'SUPABASE_JWT_SECRET' ? secret : undefined,
  };
  return reader as unknown as ConfigService;
}

@Module({
  imports: [PrismaModule],
  controllers: [EventsController, EventsCronController],
  providers: [
    EventsService,
    {
      provide: EventFeedCursorService,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new EventFeedCursorService(eventFeedCursorKeyConfig(config)),
    },
    CronSecretGuard,
  ],
  exports: [EventsService],
})
export class EventsModule {}
