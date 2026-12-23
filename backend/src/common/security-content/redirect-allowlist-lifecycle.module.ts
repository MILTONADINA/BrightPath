import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import {
  PLATFORM_OPERATORS,
  REFUSING_PLATFORM_OPERATORS,
} from './governed-record.helper';
import { RedirectAllowlistLifecycleService } from './redirect-allowlist-lifecycle.service';

/**
 * Feature 33 FR-032. The platform operator port refuses until bound. No route:
 * it ships with an execution identity and a live operator grant check.
 */
@Module({
  imports: [PrismaModule],
  providers: [
    { provide: PLATFORM_OPERATORS, useValue: REFUSING_PLATFORM_OPERATORS },
    RedirectAllowlistLifecycleService,
  ],
})
export class RedirectAllowlistLifecycleModule {}
