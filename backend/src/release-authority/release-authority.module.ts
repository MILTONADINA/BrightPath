import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import {
  PRODUCTION_RELEASE_AUTHORITY_SOURCES,
  RELEASE_AUTHORITY_SOURCES,
} from './release-authority-sources';
import { ReleaseDiscoveryController } from './release-discovery.controller';
import { ReleaseDiscoveryService } from './release-discovery.service';
import { ReleaseEnvelopeService } from './release-envelope.service';

/**
 * INV-AUTHZ-032 — release authority wiring. Global so the first global guard
 * (ReleaseAdmissionGuard, registered in AppModule) can consult the envelope.
 * The sources are the fixed production sources: no trust root and no durable
 * control plane until their accepted implementations exist.
 */
@Global()
@Module({
  // RolesGuard on the discovery controller resolves PrismaService.
  imports: [PrismaModule],
  controllers: [ReleaseDiscoveryController],
  providers: [
    {
      provide: RELEASE_AUTHORITY_SOURCES,
      useValue: PRODUCTION_RELEASE_AUTHORITY_SOURCES,
    },
    ReleaseEnvelopeService,
    ReleaseDiscoveryService,
  ],
  exports: [ReleaseEnvelopeService],
})
export class ReleaseAuthorityModule {}
