import { Module } from '@nestjs/common';
import { SecurityOpsController } from './security-ops.controller';
import { SecurityRoundsService } from './security-rounds.service';
import { SecurityIncidentsService } from './security-incidents.service';
import { PrismaModule } from '../prisma/prisma.module';
import { SecurityOperationsIncidentsController } from './security-operations-incidents.controller';
import {
  PrivacyIncidentCapabilitySource,
  PrivacyIncidentProfileGuard,
  SecurityOperationsIncidentsHelper,
} from './security-operations-incidents.helper';

@Module({
  imports: [PrismaModule],
  // Feature 81: the privacy-incident register is a separate record family
  // (privacy_incidents*) from the patrol/campus-incident log above.
  controllers: [SecurityOpsController, SecurityOperationsIncidentsController],
  providers: [
    SecurityRoundsService,
    SecurityIncidentsService,
    SecurityOperationsIncidentsHelper,
    PrivacyIncidentCapabilitySource,
    PrivacyIncidentProfileGuard,
  ],
  exports: [SecurityRoundsService, SecurityIncidentsService],
})
export class SecurityOpsModule {}
