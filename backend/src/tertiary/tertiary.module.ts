import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { TertiaryAdmissionController } from './tertiary-admission.controller';
import { TertiaryAdmissionDecisionService } from './tertiary-admission-decision.service';
import { TertiaryAdmissionService } from './tertiary-admission.service';
import { TertiaryEquivalencyController } from './tertiary-equivalency.controller';
import { TertiaryEquivalencyService } from './tertiary-equivalency.service';
import { TertiaryOfferResponseService } from './tertiary-offer-response.service';
import { TertiaryPolicyController } from './tertiary-policy.controller';
import { TertiaryPolicyService } from './tertiary-policy.service';
import { TertiaryProgrammeController } from './tertiary-programme.controller';
import { TertiaryProgrammeService } from './tertiary-programme.service';

/**
 * BPB-TERTIARY-ADMISSION-PROGRESSION (feature 84). Not admitted by any release
 * profile: every route stays behind ReleaseAdmissionGuard until a tertiary
 * profile enables the exact operation (LB-04).
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    TertiaryPolicyController,
    TertiaryProgrammeController,
    TertiaryAdmissionController,
    TertiaryEquivalencyController,
  ],
  providers: [
    TertiaryPolicyService,
    TertiaryProgrammeService,
    TertiaryAdmissionService,
    TertiaryAdmissionDecisionService,
    TertiaryOfferResponseService,
    TertiaryEquivalencyService,
  ],
})
export class TertiaryModule {}
