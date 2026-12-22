import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import {
  PLATFORM_OPERATORS,
  REFUSING_PLATFORM_OPERATORS,
} from '../security-content/governed-record.helper';
import { SecurityProfileLifecycleController } from './security-profile-lifecycle.controller';
import { SecurityProfileLifecycleService } from './security-profile-lifecycle.service';
import { SecurityProfileVersionService } from './security-profile-version.service';

/** Feature 33 FR-031. The platform operator port refuses until bound. */
@Module({
  imports: [PrismaModule],
  controllers: [SecurityProfileLifecycleController],
  providers: [
    { provide: PLATFORM_OPERATORS, useValue: REFUSING_PLATFORM_OPERATORS },
    SecurityProfileVersionService,
    SecurityProfileLifecycleService,
  ],
})
export class SecurityProfileLifecycleModule {}
