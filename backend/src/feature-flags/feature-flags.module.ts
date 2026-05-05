import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { FeatureFlagsService } from './feature-flags.service';
import { FeatureFlagsCoreService } from './feature-flags-core.service';
import { FeatureFlagsAdminService } from './feature-flags-admin.service';
import { FeatureFlagsController } from './feature-flags.controller';
import { FeatureFlagGuard } from './feature-flag.guard';

@Module({
  imports: [PrismaModule],
  controllers: [FeatureFlagsController],
  providers: [
    FeatureFlagsService,
    FeatureFlagsCoreService,
    FeatureFlagsAdminService,
    FeatureFlagGuard,
  ],
  exports: [FeatureFlagsService, FeatureFlagGuard],
})
export class FeatureFlagsModule {}
