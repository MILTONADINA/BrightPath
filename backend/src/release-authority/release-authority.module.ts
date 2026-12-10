import { Module } from '@nestjs/common';
import {
  APP_INTERCEPTOR,
  DiscoveryModule,
  DiscoveryService,
} from '@nestjs/core';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { discoverReleaseControllers } from '../release-catalogue/adr007-release-inventory.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { systemEmailExecutionDefinitions } from '../communication/email/system-email/system-email-execution.helper';
import { verifiedPracticeMailRuntime } from '../communication/email/system-email/system-email-transport-configuration.helper';
import { admittedReleaseEntries, parseReleaseBuildAllowlist } from '../release-catalogue/adr007-release-exclusion.helper';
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
import { ReleaseAuthorityControlController } from './release-authority-control.controller';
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
  imports: [DiscoveryModule, PrismaModule],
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
      ],
      useFactory: (
        prisma: PrismaService,
        store: ReleaseAuthorityBootInstallationStore,
        discovery: DiscoveryService,
      ) =>
        bootReleaseAuthority(
          prisma,
          store,
          process.env,
          {},
          {
            entries: RELEASE_CATALOGUE_ENTRIES,
            children: (key, source) => systemEmailExecutionDefinitions(prisma,
              admittedReleaseEntries(RELEASE_CATALOGUE_ENTRIES, parseReleaseBuildAllowlist(process.env.RELEASE_BUILD_ALLOWLIST_JSON)), key,
              () => process.env, () => verifiedPracticeMailRuntime(source, process.env)),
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
    ReleaseAuthorityProfileReader,
    ReleaseAuthorityFenceInterceptor,
    { provide: APP_INTERCEPTOR, useExisting: ReleaseAuthorityFenceInterceptor },
    releaseAuthorityOperatorSessionSourceProvider(),
    ...releaseAuthorityControlProviders(),
  ],
  controllers: [ReleaseAuthorityControlController],
  exports: [
    RELEASE_AUTHORITY_BOOT,
    RELEASE_AUTHORITY_GATE,
    ReleaseAuthorityGate,
    ReleaseAuthorityStore,
    ReleaseAuthorityAdmissionStore,
    ReleaseAuthorityProfileReader,
  ],
})
export class ReleaseAuthorityModule {}
