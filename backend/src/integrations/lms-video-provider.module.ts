import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { LmsVideoProviderController } from './lms-video-provider.controller';
import { LmsVideoCapabilityGuard } from './lms-video-provider.helper';
import { LmsVideoProviderProfileService } from './lms-video-provider-profile.service';

/**
 * Feature 72 (BPB-LMS-VIDEO-PROVIDER) profile gate. Its own module so no
 * shared module changes; register it once in the app module imports.
 */
@Module({
  imports: [PrismaModule],
  controllers: [LmsVideoProviderController],
  providers: [LmsVideoProviderProfileService, LmsVideoCapabilityGuard],
  exports: [LmsVideoProviderProfileService, LmsVideoCapabilityGuard],
})
export class LmsVideoProviderModule {}
