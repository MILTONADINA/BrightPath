import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import {
  PLATFORM_OPERATORS,
  REFUSING_PLATFORM_OPERATORS,
} from '../security-content/governed-record.helper';
import { SecurityProfileLifecycleService } from './security-profile-lifecycle.service';
import { SecurityProfileVersionService } from './security-profile-version.service';

/**
 * Feature 33 FR-031. The platform operator port refuses until bound. No route:
 * it ships with an execution identity and a live operator grant check.
 */
@Module({
  imports: [PrismaModule],
  providers: [
    { provide: PLATFORM_OPERATORS, useValue: REFUSING_PLATFORM_OPERATORS },
    SecurityProfileVersionService,
    SecurityProfileLifecycleService,
  ],
})
export class SecurityProfileLifecycleModule {}
