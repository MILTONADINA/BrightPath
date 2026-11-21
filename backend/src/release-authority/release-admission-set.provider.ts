import { Module } from '@nestjs/common';
import { resolveStagingReleaseAdmission } from './staging-boot-policy.loader';

export const RELEASE_ADMISSION_SET = Symbol('RELEASE_ADMISSION_SET');

/** A singleton startup resolution; failure aborts Nest bootstrap/readiness. */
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
