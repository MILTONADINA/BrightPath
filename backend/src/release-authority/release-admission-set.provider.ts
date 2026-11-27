import { Global, Module } from '@nestjs/common';
import { resolveStagingReleaseAdmission } from './staging-boot-policy.loader';

export const RELEASE_ADMISSION_SET = Symbol('RELEASE_ADMISSION_SET');

/**
 * A singleton startup resolution; failure aborts Nest bootstrap/readiness.
 * Global so every module that guards a release-gated route (the identity
 * gates and, since E9, the feature-19 finance applicability and contract
 * guards) injects the SAME immutable admission set instead of resolving it
 * again per module or per request (INV-AUTHZ-045).
 */
@Global()
@Module({
  providers: [
    {
      provide: RELEASE_ADMISSION_SET,
      useFactory: () => resolveStagingReleaseAdmission(process.env),
    },
  ],
  exports: [RELEASE_ADMISSION_SET],
})
export class ReleaseAdmissionSetModule {}
