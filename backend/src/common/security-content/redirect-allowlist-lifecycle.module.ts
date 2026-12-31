import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { PLATFORM_OPERATOR_PORT_PROVIDER } from '../../release-authority/platform-operator-identity.guard';
import { RedirectAllowlistLifecycleController } from './redirect-allowlist-lifecycle.controller';
import { RedirectAllowlistLifecycleService } from './redirect-allowlist-lifecycle.service';

/** Feature 33 FR-032. The platform operator port is the rostered operator
 * of feature 30 FR-101. */
@Module({
  imports: [PrismaModule],
  controllers: [RedirectAllowlistLifecycleController],
  providers: [
    PLATFORM_OPERATOR_PORT_PROVIDER,
    RedirectAllowlistLifecycleService,
  ],
})
export class RedirectAllowlistLifecycleModule {}
