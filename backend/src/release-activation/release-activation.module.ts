import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ReleaseActivationController } from './release-activation.controller';
import { ReleaseActivationService } from './release-activation.service';
import {
  DenyAllReleaseAuthorityVerifier,
  DenyAllReleaseReadinessEvaluator,
  DenyAllReleaseRevalidationEvaluator,
  RELEASE_AUTHORITY_VERIFIER,
  RELEASE_READINESS_EVALUATOR,
  RELEASE_REVALIDATION_EVALUATOR,
} from './release-activation-ports';

/**
 * Release activation (FR-015 / US-15.6). The bound ports are the deny-all
 * defaults until LB-10 and ADR-007 are accepted; replacing a binding is a
 * reviewed change to this module.
 */
@Module({
  imports: [PrismaModule],
  controllers: [ReleaseActivationController],
  providers: [
    ReleaseActivationService,
    {
      provide: RELEASE_AUTHORITY_VERIFIER,
      useClass: DenyAllReleaseAuthorityVerifier,
    },
    {
      provide: RELEASE_READINESS_EVALUATOR,
      useClass: DenyAllReleaseReadinessEvaluator,
    },
    {
      provide: RELEASE_REVALIDATION_EVALUATOR,
      useClass: DenyAllReleaseRevalidationEvaluator,
    },
  ],
  exports: [RELEASE_AUTHORITY_VERIFIER],
})
export class ReleaseActivationModule {}
