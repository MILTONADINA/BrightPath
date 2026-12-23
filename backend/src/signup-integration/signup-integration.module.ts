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
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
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
  refusingSignupTrialTerms,
  SIGNUP_TRIAL_TERMS,
  type SignupTrialTermsSource,
} from './signup-trial-terms.port';
import { SignupPracticeAdmission } from './signup-practice-admission.helper';
import { SchoolStandingController } from '../school-standing/school-standing.controller';
import {
  SCHOOL_STANDING,
  SchoolStanding,
} from '../school-standing/school-standing.service';

// The five ceremony routes have no register row, so no catalogue entry, and a
// release-restricted runtime refuses to start on a mounted unlisted route
// (feature 39 FR-008): it does not mount them. The non-serving OpenAPI export
// still documents them. Mount them everywhere once their entries are joined.
const ceremonyRoutes =
  !isReleaseRestrictedRuntime(process.env) ||
  process.env.SWAGGER_EXPORT === 'true'
    ? [SignupPersonBffController]
    : [];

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
  controllers: [...ceremonyRoutes, SchoolStandingController],
  providers: [
    SignupApprovalBoundary,
    // INV-AUTHZ-554: published terms issue the offer; nothing published refuses.
    // The price list binds the source; until then nothing is published.
    { provide: SIGNUP_TRIAL_TERMS, useValue: refusingSignupTrialTerms },
    {
      provide: SIGNUP_TRIAL_OFFERS,
      inject: [SIGNUP_TRIAL_TERMS],
      useFactory: signupTrialOffers,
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
  exports: [SignupApprovalBoundary, SCHOOL_STANDING],
})
export class SignupIntegrationModule {}
