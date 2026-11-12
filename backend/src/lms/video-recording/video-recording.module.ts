import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import {
  NoAdmittedRecordingOperation,
  NoVideoRecordingCapabilityGrants,
  VIDEO_RECORDING_CAPABILITY_GRANTS,
  VIDEO_RECORDING_OPERATION_SOURCE,
  VideoRecordingAuthority,
} from './video-recording-authority.helper';
import { VideoRecordingConsentController } from './video-recording-consent.controller';
import { VideoRecordingConsentService } from './video-recording-consent.service';
import { VideoRecordingController } from './video-recording.controller';
import { VideoRecordingService } from './video-recording.service';

/**
 * FR-004 recording controls and quarantine. Both bound sources are the
 * deny-all defaults: no release profile admits `record` (OWNER-PROVIDER-001,
 * LB-08) and no capability grant source exists (OWNER-GRANT-001). Replacing
 * either provider is the only way to enable recording.
 */
@Module({
  imports: [PrismaModule],
  controllers: [VideoRecordingController, VideoRecordingConsentController],
  providers: [
    VideoRecordingAuthority,
    VideoRecordingService,
    VideoRecordingConsentService,
    {
      provide: VIDEO_RECORDING_CAPABILITY_GRANTS,
      useClass: NoVideoRecordingCapabilityGrants,
    },
    {
      provide: VIDEO_RECORDING_OPERATION_SOURCE,
      useClass: NoAdmittedRecordingOperation,
    },
  ],
  exports: [VideoRecordingAuthority],
})
export class VideoRecordingModule {}
