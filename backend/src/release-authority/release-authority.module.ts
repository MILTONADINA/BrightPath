import { Module } from '@nestjs/common';
import {
  APP_INTERCEPTOR,
  DiscoveryModule,
  DiscoveryService,
  ModuleRef,
} from '@nestjs/core';
import { PrismaModule } from '../prisma/prisma.module';
import { ReleaseControlModule } from '../release-control/release-control.module';
import { PrismaService } from '../prisma/prisma.service';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ReleaseAuthorityFenceInterceptor } from './release-authority-fence.interceptor';
import { ApplicationResponseFenceInterceptor } from './release-response-scope.interceptor';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
} from './release-authority-gate.helper';
import { bootReleaseAuthority } from './release-authority-boot.provider';
import { platformOperatorIdentity } from './platform-operator-execution.helper';
import { ReleaseAuthorityBootInstallationStore } from './release-authority-boot-installation.service';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ControlPlanePrerequisiteAdmission } from './control-plane-prerequisite-admission.helper';
import { ScheduledControlPlaneService } from './scheduled-control-plane.service';
import { ReleaseAuthorityAdmissionStore } from './release-authority-admission.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { ReleaseAuthorityProfileReader } from './release-authority-profile-read.service';
import { ReleaseAuthorityControlController } from './release-authority-control.controller';
import { ReleaseAuthorityCohortController } from './release-authority-cohort.controller';
import { ReleaseAuthorityControlStore } from './release-authority-control-store.service';
import {
  releaseAuthorityControlProviders,
  releaseAuthorityOperatorSessionSourceProvider,
} from './release-authority-control.providers';

/**
 * ADR-007 (Proposed) release-authority runtime: durable store, operation gate
 * and first-byte fence recheck. The only routes are the nine-operation
 * control-plane transport (release-authority-control.controller), which adds
 * no authority and refuses every request unless the operator-session adapter
 * is installed (verified practice runtime, or the owner's signed ADR-007
 * Amendment 4 receipt) and the operator's bound step-up matches. The global
 * ReleaseAdmissionGuard consults RELEASE_AUTHORITY_GATE in a restricted
 * runtime. The boot source is installed only from a fully verified and
 * durably recorded AC-012 receipt; no real policy, receipt or key exists
 * (owner ceremony pending), so in production every product operation remains
 * denied.
 */
@Module({
  imports: [DiscoveryModule, PrismaModule, ReleaseControlModule],
  providers: [
    ReleaseAuthorityStore,
    ReleaseAuthorityAdmissionStore,
    ReleaseAuthorityBootInstallationStore,
    ReleaseAuthorityControlStore,
    {
      provide: RELEASE_AUTHORITY_BOOT,
      inject: [
        PrismaService,
        ReleaseAuthorityBootInstallationStore,
        DiscoveryService,
        ModuleRef,
      ],
      useFactory: (
        prisma: PrismaService,
        store: ReleaseAuthorityBootInstallationStore,
        discovery: DiscoveryService,
        modules: ModuleRef,
      ) =>
        bootReleaseAuthority(
          prisma,
          store,
          process.env,
          {},
          {
            entries: RELEASE_CATALOGUE_ENTRIES,
            operators: platformOperatorIdentity(modules, prisma),
            controllers: () =>
              discoverReleaseControllers(
                discovery
                  .getControllers()
                  .flatMap(({ metatype }) =>
                    metatype?.prototype ? [metatype] : [],
                  ),
              ),
          },
        ),
    },
    ReleaseAuthorityGate,
    { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
    ControlPlanePrerequisiteAdmission,
    ScheduledControlPlaneService,
    ReleaseAuthorityProfileReader,
    ReleaseAuthorityFenceInterceptor,
    { provide: APP_INTERCEPTOR, useClass: ApplicationResponseFenceInterceptor },
    releaseAuthorityOperatorSessionSourceProvider(),
    ...releaseAuthorityControlProviders(),
  ],
  controllers: [
    ReleaseAuthorityControlController,
    ReleaseAuthorityCohortController,
  ],
  exports: [
    ReleaseAuthorityFenceInterceptor,
    RELEASE_AUTHORITY_GATE,
    ReleaseAuthorityGate,
    ScheduledControlPlaneService,
    ReleaseAuthorityStore,
    ReleaseAuthorityAdmissionStore,
    ReleaseAuthorityProfileReader,
  ],
})
export class ReleaseAuthorityModule {}
