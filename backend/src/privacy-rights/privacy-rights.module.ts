import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { RightsCasesController } from './rights-cases.controller';
import { RightsCaseFulfilmentController } from './rights-case-fulfilment.controller';
import { ProcessingRestrictionsController } from './processing-restrictions.controller';
import { RightsCaseIntakeService } from './rights-case-intake.service';
import { RightsCaseDecisionService } from './rights-case-decision.service';
import { RightsCaseFulfilmentService } from './rights-case-fulfilment.service';
import { ProcessingRestrictionService } from './processing-restriction.service';
import { ProcessingRestrictionBoundaryService } from './processing-restriction-boundary.service';

/** Feature 83: privacy rights cases, corrections and processing restrictions. */
@Module({
  imports: [PrismaModule],
  controllers: [
    RightsCasesController,
    RightsCaseFulfilmentController,
    ProcessingRestrictionsController,
  ],
  providers: [
    RightsCaseIntakeService,
    RightsCaseDecisionService,
    RightsCaseFulfilmentService,
    ProcessingRestrictionService,
    ProcessingRestrictionBoundaryService,
  ],
  exports: [ProcessingRestrictionBoundaryService],
})
export class PrivacyRightsModule {}
