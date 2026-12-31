import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { PLATFORM_OPERATORS } from './governed-record.helper';
import { RedirectAllowlistLifecycleController } from './redirect-allowlist-lifecycle.controller';
import { RedirectAllowlistLifecycleService } from './redirect-allowlist-lifecycle.service';
import { OperatorGrantPlatformOperators } from './redirect-allowlist-operators';

/**
 * Feature 33 FR-032: the platform operator port is the live platform-operator
 * grant. The routes are catalogued under a pending requirement on no release
 * list, so a release-restricted runtime refuses them.
 */
@Module({
  imports: [PrismaModule],
  controllers: [RedirectAllowlistLifecycleController],
  providers: [
    { provide: PLATFORM_OPERATORS, useClass: OperatorGrantPlatformOperators },
    RedirectAllowlistLifecycleService,
  ],
})
export class RedirectAllowlistLifecycleModule {}
