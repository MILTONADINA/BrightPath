import { Module } from '@nestjs/common';
import { ConsentsController } from './consents.controller';
import { ConsentsService } from './consents.service';
import { PrismaService } from '../prisma/prisma.service';
import { UserConsentHistoryController } from './user-consent-history.controller';
import { UserConsentHistoryService } from './user-consent-history.service';
import { ConsentClassCheckController } from './consent-class-check.controller';
import { ConsentClassCheckService } from './consent-class-check.service';
import { ConsentScopeController } from './consent-scope.controller';
import { ConsentScopeService } from './consent-scope.service';
import {
  ConsentQueuedRecheckService,
  CONSENT_LAWFUL_EXCEPTION_VERIFIER,
  UnregisteredLawfulExceptionVerifier,
} from './consent-queued-recheck.service';
import {
  APPROVED_CONSENT_PURPOSES,
  CONSENT_PURPOSE_REGISTRY,
} from './consent-purpose-registry';
import {
  CONSENT_AGE_BASIS_RESOLVER,
  UnapprovedJurisdictionAgeBasisResolver,
} from './consent-age-basis';

/**
 * Feature 83 scoped consent (FR-007 / FR-008) is bound to its DENY defaults:
 * an empty purpose registry, an age-basis resolver that answers UNKNOWN and a
 * lawful-exception verifier that always denies, until a release profile
 * approves real values.
 */
@Module({
  controllers: [
    ConsentsController,
    UserConsentHistoryController,
    ConsentScopeController,
    ConsentClassCheckController,
  ],
  providers: [
    ConsentsService,
    ConsentClassCheckService,
    UserConsentHistoryService,
    PrismaService,
    ConsentScopeService,
    ConsentQueuedRecheckService,
    { provide: CONSENT_PURPOSE_REGISTRY, useValue: APPROVED_CONSENT_PURPOSES },
    {
      provide: CONSENT_AGE_BASIS_RESOLVER,
      useClass: UnapprovedJurisdictionAgeBasisResolver,
    },
    {
      provide: CONSENT_LAWFUL_EXCEPTION_VERIFIER,
      useClass: UnregisteredLawfulExceptionVerifier,
    },
  ],
  exports: [ConsentScopeService, ConsentQueuedRecheckService],
})
export class ConsentsModule {}
