import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { PrismaModule } from '../prisma/prisma.module';
import { ReleaseAuthorityFenceInterceptor } from './release-authority-fence.interceptor';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
} from './release-authority-gate.helper';
import { resolveProductionBootSource } from './production-boot-policy.loader';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityAdmissionStore } from './release-authority-admission.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';

/**
 * ADR-007 (Proposed) release-authority runtime: durable store, operation gate
 * and first-byte fence recheck. Adds no route. The global
 * ReleaseAdmissionGuard consults RELEASE_AUTHORITY_GATE in a restricted
 * runtime. No boot policy is installed (owner ceremony pending), so in
 * production every product operation remains denied.
 */
@Module({
  imports: [PrismaModule],
  providers: [
    ReleaseAuthorityStore,
    ReleaseAuthorityAdmissionStore,
    { provide: RELEASE_AUTHORITY_BOOT, useFactory: () => resolveProductionBootSource() },
    ReleaseAuthorityGate,
    { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
    ReleaseAuthorityFenceInterceptor,
    { provide: APP_INTERCEPTOR, useExisting: ReleaseAuthorityFenceInterceptor },
  ],
  exports: [RELEASE_AUTHORITY_GATE, ReleaseAuthorityGate, ReleaseAuthorityStore, ReleaseAuthorityAdmissionStore],
})
export class ReleaseAuthorityModule {}
