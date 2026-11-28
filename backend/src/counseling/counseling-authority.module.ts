import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { CounselingCapabilityService } from './counseling-capability.service';
import { CounselingLegacyAccessService } from './counseling-legacy-access.service';

/**
 * FR-007: the capability source and the session-assignment predicate that the
 * legacy counseling doors in the disciplinary and students modules use, so
 * they authorize exactly as this module's own routes do. It declares NO
 * controller: importing it never registers a counseling route, so the
 * counseling controllers stay reachable only through CounselingModule
 * (FR-009 / LB-06-F15 measure the compiled module graph).
 */
@Module({
  imports: [PrismaModule],
  providers: [CounselingCapabilityService, CounselingLegacyAccessService],
  exports: [CounselingCapabilityService, CounselingLegacyAccessService],
})
export class CounselingAuthorityModule {}
