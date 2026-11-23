import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseAuthorityFenceInterceptor } from './release-authority-fence.interceptor';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
} from './release-authority-gate.helper';
import { bootReleaseAuthority } from './release-authority-boot.provider';
import { ReleaseAuthorityBootInstallationStore } from './release-authority-boot-installation.service';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityAdmissionStore } from './release-authority-admission.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { ReleaseAuthorityProfileReader } from './release-authority-profile-read.service';

/**
 * ADR-007 (Proposed) release-authority runtime: durable store, operation gate
 * and first-byte fence recheck. Adds no route. The global
 * ReleaseAdmissionGuard consults RELEASE_AUTHORITY_GATE in a restricted
 * runtime. The boot source is installed only from a fully verified and
 * durably recorded AC-012 receipt; no real policy, receipt or key exists
 * (owner ceremony pending), so in production every product operation remains
 * denied.
 */
@Module({
  imports: [PrismaModule],
  providers: [
    ReleaseAuthorityStore,
    ReleaseAuthorityAdmissionStore,
    ReleaseAuthorityBootInstallationStore,
    {
      provide: RELEASE_AUTHORITY_BOOT,
      inject: [PrismaService, ReleaseAuthorityBootInstallationStore],
      useFactory: (
        prisma: PrismaService,
        store: ReleaseAuthorityBootInstallationStore,
      ) => bootReleaseAuthority(prisma, store),
    },
    ReleaseAuthorityGate,
    { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
    ReleaseAuthorityProfileReader,
    ReleaseAuthorityFenceInterceptor,
    { provide: APP_INTERCEPTOR, useExisting: ReleaseAuthorityFenceInterceptor },
  ],
  exports: [
    RELEASE_AUTHORITY_GATE,
    ReleaseAuthorityGate,
    ReleaseAuthorityStore,
    ReleaseAuthorityAdmissionStore,
    ReleaseAuthorityProfileReader,
  ],
})
export class ReleaseAuthorityModule {}
