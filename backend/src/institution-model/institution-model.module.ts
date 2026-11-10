import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { InstitutionModelApprovalsService } from './institution-model-approvals.service';
import { InstitutionModelClaimsService } from './institution-model-claims.service';
import { InstitutionModelController } from './institution-model.controller';
import { InstitutionModelMessagingController } from './institution-model-messaging.controller';
import { InstitutionModelConsentService } from './institution-model-consent.service';
import { InstitutionModelMessagingService } from './institution-model-messaging.service';
import { InstitutionModelSandboxAdapter } from './institution-model-sandbox-adapter';

/** BPB-INSTITUTION-MODEL (feature 62): non-activating policy records, FR-001/002/012. */
@Module({
  imports: [PrismaModule],
  controllers: [
    InstitutionModelController,
    InstitutionModelMessagingController,
  ],
  providers: [
    InstitutionModelClaimsService,
    InstitutionModelApprovalsService,
    InstitutionModelConsentService,
    InstitutionModelMessagingService,
    InstitutionModelSandboxAdapter,
  ],
})
export class InstitutionModelModule {}
