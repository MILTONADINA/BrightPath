import { Module } from '@nestjs/common';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
} from '../../auth/role-grants/authority-source.ports';
import { PrismaOperatorRosterMark } from '../../auth/role-grants/operator-roster-mark.store';
import { InstalledOperatorRosterSource } from '../../auth/role-grants/operator-roster.source';
import { PrismaModule } from '../../prisma/prisma.module';
import { PLATFORM_OPERATORS } from './governed-record.helper';
import { RedirectAllowlistLifecycleController } from './redirect-allowlist-lifecycle.controller';
import { RedirectAllowlistLifecycleService } from './redirect-allowlist-lifecycle.service';
import { OperatorGrantPlatformOperators } from './redirect-allowlist-operators';
import { RedirectOperatorDutyGuard } from './redirect-allowlist-duty.guard';

/**
 * Feature 33 FR-032: the platform operator port is the signed roster duty plus
 * the live platform-operator grant. The routes are catalogued under a pending requirement on no release
 * list, so a release-restricted runtime refuses them.
 */
@Module({
  imports: [PrismaModule],
  controllers: [RedirectAllowlistLifecycleController],
  providers: [
    {
      provide: OPERATOR_ROSTER_SOURCE,
      useClass: InstalledOperatorRosterSource,
    },
    { provide: OPERATOR_ROSTER_MARK, useClass: PrismaOperatorRosterMark },
    { provide: PLATFORM_OPERATORS, useClass: OperatorGrantPlatformOperators },
    RedirectOperatorDutyGuard,
    RedirectAllowlistLifecycleService,
  ],
})
export class RedirectAllowlistLifecycleModule {}
