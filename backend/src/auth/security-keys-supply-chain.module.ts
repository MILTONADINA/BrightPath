import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { SecurityKeysSupplyChainController } from './security-keys-supply-chain.controller';
import { SecurityKeyVersionsService } from './security-key-versions.service';
import { SecurityKeyRotationService } from './security-key-rotation.service';
import { SecurityReleaseEvidenceService } from './security-release-evidence.service';
import { ReleaseEvidenceDutyModule } from '../security/release-evidence/release-evidence-duty.module';
import { ClientClaimsService } from '../security/client-claims.service';

/** Feature 80: operator key versions, two-person rotation, release evidence, client claims. */
@Module({
  imports: [PrismaModule, ReleaseEvidenceDutyModule],
  controllers: [SecurityKeysSupplyChainController],
  providers: [
    SecurityKeyVersionsService,
    SecurityKeyRotationService,
    SecurityReleaseEvidenceService,
    ClientClaimsService,
  ],
  exports: [ClientClaimsService],
})
export class SecurityKeysSupplyChainModule {}
