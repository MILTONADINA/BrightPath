import { Module } from '@nestjs/common';
import {
  ADMISSIONS_NOTIFICATION_CHANNELS,
  AdmissionsNotificationChannelAdapter,
  DisabledAdmissionsNotificationChannel,
} from './admissions-notification-channel.adapter';
import { AdmissionsOutboxRelayCronController } from './admissions-outbox-relay-cron.controller';
import { AdmissionsOutboxRelayService } from './admissions-outbox-relay.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';

/**
 * Admissions notice relay (FR-021, FR-004). The only channel binding is the
 * disabled channel: nothing leaves the platform and no provider key is read.
 * The cron route is release-gated like every admissions route (FR-017).
 */
@Module({
  controllers: [AdmissionsOutboxRelayCronController],
  providers: [
    AdmissionsReleaseGuard,
    AdmissionsOutboxRelayService,
    {
      provide: ADMISSIONS_NOTIFICATION_CHANNELS,
      useFactory: (): AdmissionsNotificationChannelAdapter[] => [
        new DisabledAdmissionsNotificationChannel(),
      ],
    },
  ],
  exports: [AdmissionsOutboxRelayService],
})
export class AdmissionsOutboxRelayModule {}
