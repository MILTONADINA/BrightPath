import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { TertiaryAdmissionController } from './tertiary-admission.controller';
import { TertiaryAdmissionDecisionService } from './tertiary-admission-decision.service';
import { TertiaryAdmissionService } from './tertiary-admission.service';
import { TertiaryEnrolmentController } from './tertiary-enrolment.controller';
import { TertiaryEnrolmentService } from './tertiary-enrolment.service';
import { TertiaryIdentifierService } from './tertiary-identifier.service';
import { TertiaryWaitlistController } from './tertiary-waitlist.controller';
import { TertiaryWaitlistReleaseService } from './tertiary-waitlist-release.service';
import { TertiaryWaitlistResponseService } from './tertiary-waitlist-response.service';
import { TertiaryWaitlistService } from './tertiary-waitlist.service';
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
    TertiaryEnrolmentController,
    TertiaryWaitlistController,
  ],
  providers: [
    TertiaryPolicyService,
    TertiaryProgrammeService,
    TertiaryAdmissionService,
    TertiaryAdmissionDecisionService,
    TertiaryOfferResponseService,
    TertiaryEquivalencyService,
    TertiaryWaitlistService,
    TertiaryWaitlistReleaseService,
    TertiaryWaitlistResponseService,
    TertiaryEnrolmentService,
    TertiaryIdentifierService,
  ],
})
export class TertiaryModule {}
