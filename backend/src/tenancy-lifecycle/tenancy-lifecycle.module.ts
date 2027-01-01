import { Module } from '@nestjs/common';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { RoleGrantTenancyLifecycleGrants } from '../auth/role-grants/role-grant-module-adapters';
import { SupabaseModule } from '../supabase/supabase.module';
import { PrismaModule } from '../prisma/prisma.module';
import { CacheModule } from '../cache/cache.module';
import {
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
} from './tenancy-lifecycle-authority.port';
import { SessionElevationTenancyLifecycleStepUp } from './session-elevation-step-up.adapter';
import {
  COLLECTION_EVIDENCE,
  UnconfiguredCollectionEvidence,
} from './collection-evidence.port';
import { TenantRestrictionController } from './tenant-restriction.controller';
import { TenantRestrictionService } from './tenant-restriction.service';
import { CommercialOfferController } from './commercial-offer.controller';
import { CommercialOfferService } from './commercial-offer.service';
import { FeatureCatalogueController } from './feature-catalogue.controller';
import { FeatureCatalogueService } from './feature-catalogue.service';
import { CancellationTermsController } from './cancellation-terms.controller';
import { CancellationTermsService } from './cancellation-terms.service';
import { TenantOffersController } from './tenant-offers.controller';
import { TenantSubscriptionTermsController } from './tenant-subscription-terms.controller';
import { TrialOffersController } from './trial-offers.controller';
import { TenantChoicesController } from './tenant-choices.controller';
import { SubscriptionActivationService } from './subscription-activation.service';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { ActivationOffersService } from './activation-offers.service';
import { TenantTrialService } from './tenant-trial.service';
import { SchoolRenameController } from './school-rename.controller';
import { SchoolRenameService } from './school-rename.service';
import { SchoolInstitutionTypeController } from './school-institution-type.controller';
import { SchoolInstitutionTypeService } from './school-institution-type.service';
import { SchoolCreateController } from './school-create.controller';
import { SchoolGroupController } from './school-group.controller';
import { SchoolCreateService } from './school-create.service';
import { SchoolArchiveController } from './school-archive.controller';
import { SchoolArchiveService } from './school-archive.service';
import { QuotaReservationService } from './quota-reservation.service';
import { AuthorityGenerationService } from './authority-generation.service';
import { AuthorityGenerationGuard } from './authority-generation.guard';
import {
  DenyAllRetainedPathGrants,
  NoRetainedPathPolicy,
  RETAINED_PATH_GRANTS,
  RETAINED_PATH_POLICY,
} from './revocation-effect.helper';
import {
  CUSTODY_EXCEPTION_GRANTS,
  CUSTODY_POLICY_SOURCE,
  DenyAllCustodyExceptionGrants,
  NoCustodyPolicy,
} from './revocation-custody.policy';
import { RevocationCustodyService } from './revocation-custody.service';
import { EntitlementSuspensionController } from './entitlement-suspension.controller';
import { EntitlementSuspensionService } from './entitlement-suspension.service';
import { TenantCancellationController } from './tenant-cancellation.controller';
import { TenantCancellationService } from './tenant-cancellation.service';
import {
  TENANT_BILLING_STOP,
  UnconfiguredTenantBillingStop,
} from './tenant-cancellation.helper';
import { LifecycleTimelineController } from './lifecycle-timeline.controller';
import { LifecycleTimelineService } from './lifecycle-timeline.service';
import { LifecycleBoundaryGuard } from './lifecycle-boundary.guard';
import { SchoolMoveController } from './school-move.controller';
import { SchoolMoveService } from './school-move.service';
import { StaffTransferController } from './staff-transfer.controller';
import { StaffTransferService } from './staff-transfer.service';

/**
 * Feature 36 tenancy lifecycle. Grants come from the role-grant store and
 * step-up from the acting session's purpose-bound elevation; collection
 * evidence and the other ports stay deny/indeterminate by default until an
 * owner-approved source replaces the default provider.
 */
@Module({
  imports: [SupabaseModule, PrismaModule, CacheModule, RoleGrantsModule],
  controllers: [
    TenantRestrictionController,
    CommercialOfferController,
    FeatureCatalogueController,
    CancellationTermsController,
    TenantOffersController,
    TenantSubscriptionTermsController,
    TrialOffersController,
    TenantChoicesController,
    SchoolRenameController,
    SchoolInstitutionTypeController,
    SchoolCreateController,
    SchoolGroupController,
    SchoolArchiveController,
    EntitlementSuspensionController,
    TenantCancellationController,
    LifecycleTimelineController,
    SchoolMoveController,
    StaffTransferController,
  ],
  providers: [
    // OWNER-GRANT-001: list A rows 2-3 resolve from the role-grant store.
    {
      provide: TENANCY_LIFECYCLE_GRANTS,
      useExisting: RoleGrantTenancyLifecycleGrants,
    },
    // LB-06-F08: purpose-bound step-up of the acting BFF session (session_elevations).
    {
      provide: TENANCY_LIFECYCLE_STEP_UP,
      useClass: SessionElevationTenancyLifecycleStepUp,
    },
    { provide: COLLECTION_EVIDENCE, useClass: UnconfiguredCollectionEvidence },
    TenancyLifecycleAuthority,
    TenantRestrictionService,
    CommercialOfferService,
    FeatureCatalogueService,
    CancellationTermsService,
    SubscriptionActivationService,
    // Clears SubscriptionGuard's per-tenant snapshot after an activation.
    SubscriptionCacheService,
    ActivationOffersService,
    TenantTrialService,
    SchoolRenameService,
    SchoolInstitutionTypeService,
    SchoolCreateService,
    SchoolArchiveService,
    QuotaReservationService,
    AuthorityGenerationService,
    AuthorityGenerationGuard,
    { provide: RETAINED_PATH_POLICY, useClass: NoRetainedPathPolicy },
    { provide: RETAINED_PATH_GRANTS, useClass: DenyAllRetainedPathGrants },
    { provide: CUSTODY_POLICY_SOURCE, useClass: NoCustodyPolicy },
    {
      provide: CUSTODY_EXCEPTION_GRANTS,
      useClass: DenyAllCustodyExceptionGrants,
    },
    RevocationCustodyService,
    { provide: TENANT_BILLING_STOP, useClass: UnconfiguredTenantBillingStop },
    EntitlementSuspensionService,
    TenantCancellationService,
    LifecycleTimelineService,
    LifecycleBoundaryGuard,
    SchoolMoveService,
    StaffTransferService,
  ],
  exports: [
    TenancyLifecycleAuthority,
    QuotaReservationService,
    AuthorityGenerationService,
    AuthorityGenerationGuard,
    RETAINED_PATH_POLICY,
    RETAINED_PATH_GRANTS,
    CUSTODY_POLICY_SOURCE,
    CUSTODY_EXCEPTION_GRANTS,
    RevocationCustodyService,
    LifecycleBoundaryGuard,
  ],
})
export class TenancyLifecycleModule {}
