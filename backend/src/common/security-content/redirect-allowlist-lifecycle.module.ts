import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import {
  PLATFORM_OPERATORS,
  REFUSING_PLATFORM_OPERATORS,
} from './governed-record.helper';
import { RedirectAllowlistLifecycleController } from './redirect-allowlist-lifecycle.controller';
import { RedirectAllowlistLifecycleService } from './redirect-allowlist-lifecycle.service';

/** Feature 33 FR-020. The platform operator port refuses until bound. */
@Module({
  imports: [PrismaModule],
  controllers: [RedirectAllowlistLifecycleController],
  providers: [
    { provide: PLATFORM_OPERATORS, useValue: REFUSING_PLATFORM_OPERATORS },
    RedirectAllowlistLifecycleService,
  ],
})
export class RedirectAllowlistLifecycleModule {}
