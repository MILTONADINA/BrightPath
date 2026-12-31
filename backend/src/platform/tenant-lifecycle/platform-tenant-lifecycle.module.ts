import { Module } from '@nestjs/common';
import { RoleGrantsModule } from '../../auth/role-grants/role-grants.module';
import { RoleGrantTenancyLifecycleGrants } from '../../auth/role-grants/role-grant-module-adapters';
import { SupabaseModule } from '../../supabase/supabase.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { CacheModule } from '../../cache/cache.module';
import {
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
} from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { SessionElevationTenancyLifecycleStepUp } from '../../tenancy-lifecycle/session-elevation-step-up.adapter';
import { SlugClaimController } from './slug-claim.controller';
import { SlugClaimService } from './slug-claim.service';
import { DomainClaimController } from './domain-claim.controller';
import { DomainClaimService } from './domain-claim.service';
import {
  TENANT_DOMAIN_PROOF,
} from './domain-proof.port';
import { DeletionPlanController } from './deletion-plan.controller';
import { DeletionPlanService } from './deletion-plan.service';
import {
  DELETION_EXECUTION_ADMISSION,
  DELETION_LEGAL_HOLDS,
  DELETION_RETENTION_POLICY,
  DELETION_STORE_EXECUTOR,
  DeletionExecutionNotAdmitted,
  NoCounselRetentionPolicy,
  UnconfiguredDeletionStoreExecutor,
  UnknownLegalHolds,
} from './deletion-plan.ports';

/**
 * Feature 36 slug claims (FR-024), domain claims (FR-021) and deletion plans
 * (FR-019/FR-020). Every default provider fails closed: grants deny, step-up
 * needs an elevation of the acting session, no domain-proof provider (O-36-3), no counsel retention row
 * (LB-08-RETENTION), holds unknown, execution not admitted (LB-06-F12).
 */
import { DnsTxtDomainProof } from './domain-proof.dns';

@Module({
  imports: [SupabaseModule, PrismaModule, CacheModule, RoleGrantsModule],
  controllers: [
    SlugClaimController,
    DomainClaimController,
    DeletionPlanController,
  ],
  providers: [
    // OWNER-GRANT-001: list A rows 2-3 resolve from the role-grant store.
    {
      provide: TENANCY_LIFECYCLE_GRANTS,
      useExisting: RoleGrantTenancyLifecycleGrants,
    },
    {
      provide: TENANCY_LIFECYCLE_STEP_UP,
      useClass: SessionElevationTenancyLifecycleStepUp,
    },
    // FR-021a: proof by DNS TXT lookup; it switches no traffic.
    { provide: TENANT_DOMAIN_PROOF, useFactory: () => new DnsTxtDomainProof() },
    { provide: DELETION_RETENTION_POLICY, useClass: NoCounselRetentionPolicy },
    { provide: DELETION_LEGAL_HOLDS, useClass: UnknownLegalHolds },
    {
      provide: DELETION_EXECUTION_ADMISSION,
      useClass: DeletionExecutionNotAdmitted,
    },
    {
      provide: DELETION_STORE_EXECUTOR,
      useClass: UnconfiguredDeletionStoreExecutor,
    },
    TenancyLifecycleAuthority,
    SlugClaimService,
    DomainClaimService,
    DeletionPlanService,
  ],
  exports: [SlugClaimService],
})
export class PlatformTenantLifecycleModule {}
