import { Global, Module } from '@nestjs/common';
import {
  PRODUCTION_RELEASE_AUTHORITY_SOURCES,
  RELEASE_AUTHORITY_SOURCES,
} from './release-authority-sources';
import { ReleaseEnvelopeService } from './release-envelope.service';

/**
 * INV-AUTHZ-032 — release authority wiring. Global so the first global guard
 * (ReleaseAdmissionGuard, registered in AppModule) can consult the envelope.
 * The sources are the fixed production sources: no trust root and no durable
 * control plane until their accepted implementations exist.
 */
@Global()
@Module({
  providers: [
    {
      provide: RELEASE_AUTHORITY_SOURCES,
      useValue: PRODUCTION_RELEASE_AUTHORITY_SOURCES,
    },
    ReleaseEnvelopeService,
  ],
  exports: [ReleaseEnvelopeService],
})
export class ReleaseAuthorityModule {}
