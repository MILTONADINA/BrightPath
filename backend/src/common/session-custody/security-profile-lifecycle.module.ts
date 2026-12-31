import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { PLATFORM_OPERATOR_PORT_PROVIDER } from '../../release-authority/platform-operator-identity.guard';
import { SecurityProfileLifecycleController } from './security-profile-lifecycle.controller';
import { SecurityProfileLifecycleService } from './security-profile-lifecycle.service';
import { SecurityProfileVersionService } from './security-profile-version.service';

/** Feature 33 FR-031. The platform operator port is the rostered operator
 * of feature 30 FR-101. */
@Module({
  imports: [PrismaModule],
  controllers: [SecurityProfileLifecycleController],
  providers: [
    PLATFORM_OPERATOR_PORT_PROVIDER,
    SecurityProfileVersionService,
    SecurityProfileLifecycleService,
  ],
})
export class SecurityProfileLifecycleModule {}
