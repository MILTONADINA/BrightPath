import { Global, Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import {
  BFF_WEB_SESSION_RUNTIME,
  type BffWebSessionRuntime,
} from '../auth/bff-web-session.runtime';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseAuthorityModule } from '../release-authority/release-authority.module';
import {
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityBootSource,
} from '../release-authority/release-authority-gate.helper';
import { SignupPersonBffController } from './signup-person-bff.controller';
import {
  SIGNUP_PERSON_BFF_RUNTIME,
  createSignupPersonBffRuntime,
} from './signup-person-bff.runtime';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { SignupApprovalBoundary } from './signup-approval-boundary.helper';
import { SupabaseStrategy } from '../auth/supabase.strategy';
import {
  SIGNUP_TRIAL_OFFERS,
  type SignupTrialOffers,
} from './signup-trial-opening.helper';
import { signupTrialOffers } from './signup-published-trial-offer.helper';
import {
  SIGNUP_TRIAL_TERMS,
  type SignupTrialTermsSource,
} from './signup-trial-terms.port';
import { ApprovedPriceReader } from '../platform-pricing/approved-price.reader';
import { priceListSignupTrialTerms } from './signup-price-list-terms.helper';
import { SignupSchoolOfferController } from './signup-school-offer.controller';
import { SignupSchoolOfferService } from './signup-school-offer.service';
import { SignupPracticeAdmission } from './signup-practice-admission.helper';
import { SchoolStandingController } from '../school-standing/school-standing.controller';
import {
  SCHOOL_STANDING,
  SchoolStanding,
} from '../school-standing/school-standing.service';
import { PROVISIONING_TRIAL } from '../domain-persistence/tenant-provisioning-trial.port';
import { provisioningTrial } from './signup-provisioning-trial.helper';

/** Routes have a refusing null runtime unless verified practice AND explicit config exist.
 * Global so provider receivers can ask the school standing (INV-AUTHZ-559). */
@Global()
@Module({
  imports: [
    AuthModule,
    PrismaModule,
    ReleaseAuthorityModule,
    ApproverGrantsModule,
  ],
  controllers: [
    SignupPersonBffController,
    SchoolStandingController,
    SignupSchoolOfferController,
  ],
  providers: [
    SignupApprovalBoundary,
    // INV-AUTHZ-554: published terms issue the offer; nothing published refuses.
    // The terms are the price list's approved versions. The pricing module is
    // not imported: that would mount its operator routes.
    ApprovedPriceReader,
    SignupSchoolOfferService,
    {
      provide: SIGNUP_TRIAL_TERMS,
      inject: [ApprovedPriceReader],
      useFactory: priceListSignupTrialTerms,
    },
    {
      provide: SIGNUP_TRIAL_OFFERS,
      inject: [SIGNUP_TRIAL_TERMS],
      useFactory: signupTrialOffers,
    },
    // Ledger BM-262: a provisioned school gets the sign-up trial.
    {
      provide: PROVISIONING_TRIAL,
      inject: [SIGNUP_TRIAL_OFFERS],
      useFactory: provisioningTrial,
    },
    {
      provide: SCHOOL_STANDING,
      inject: [PrismaService, RELEASE_AUTHORITY_BOOT],
      useFactory: (db: PrismaService, boot: ReleaseAuthorityBootSource) =>
        new SchoolStanding(
          db,
          new SignupPracticeAdmission(boot, () => process.env),
        ),
    },
    {
      provide: SIGNUP_PERSON_BFF_RUNTIME,
      inject: [
        PrismaService,
        RELEASE_AUTHORITY_BOOT,
        BFF_WEB_SESSION_RUNTIME,
        SupabaseStrategy,
        SIGNUP_TRIAL_OFFERS,
        SIGNUP_TRIAL_TERMS,
      ],
      useFactory: (
        db: PrismaService,
        boot: ReleaseAuthorityBootSource,
        bff: BffWebSessionRuntime | null,
        strategy: SupabaseStrategy,
        offers: SignupTrialOffers | null,
        terms: SignupTrialTermsSource,
      ) =>
        createSignupPersonBffRuntime(db, boot, bff, () => process.env, {
          strategy,
          offers,
          terms,
        }),
    },
  ],
  exports: [SignupApprovalBoundary, SCHOOL_STANDING, PROVISIONING_TRIAL],
})
export class SignupIntegrationModule {}
