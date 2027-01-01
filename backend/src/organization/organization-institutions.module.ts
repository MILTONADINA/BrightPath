import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { TenancyLifecycleModule } from '../tenancy-lifecycle/tenancy-lifecycle.module';
import { PrismaService } from '../prisma/prisma.service';
import {
  INSTITUTION_ACTIVATION_SOURCE,
  SETUP_ACTIVATION_SOURCE,
} from './organization-activation-applicability.helper';
import { InstitutionCreateGuard } from './organization-institution-create.guard';
import {
  INSTITUTION_SETUP_AUTHORITY,
  StoredInstitutionSetupAuthority,
} from './organization-institutions-authority';
import { OrganizationInstitutionsController } from './organization-institutions.controller';
import { OrganizationInstitutionsService } from './organization-institutions.service';
import { OrganizationInstitutionsTaxonomyService } from './organization-institutions-taxonomy.service';
import { OrganizationInstitutionPolicyController } from './organization-institution-policy.controller';
import { OrganizationInstitutionPolicyService } from './organization-institution-policy.service';
import { OrganizationInstitutionPolicyDraftsController } from './organization-institution-policy-drafts.controller';
import { OrganizationInstitutionTaxonomyDraftsController } from './organization-institution-taxonomy-drafts.controller';
import { OrganizationInstitutionDraftsService } from './organization-institution-drafts.service';
import { OrganizationInstitutionPublicationsService } from './organization-institution-publications.service';

/**
 * Feature 62 institution setup: FR-003 (taxonomy never enables), FR-004 (one
 * school leaf per institution), FR-005 (policy by subject and relationship) and
 * FR-021 (activation applicability). Authority is stored: named school
 * capabilities and the recorded tenant owner (P5-44).
 */
@Module({
  imports: [PrismaModule, TenancyLifecycleModule],
  controllers: [
    OrganizationInstitutionsController,
    OrganizationInstitutionPolicyController,
    OrganizationInstitutionPolicyDraftsController,
    OrganizationInstitutionTaxonomyDraftsController,
  ],
  providers: [
    OrganizationInstitutionsService,
    OrganizationInstitutionsTaxonomyService,
    OrganizationInstitutionPolicyService,
    OrganizationInstitutionDraftsService,
    OrganizationInstitutionPublicationsService,
    InstitutionCreateGuard,
    {
      provide: INSTITUTION_SETUP_AUTHORITY,
      useFactory: (prisma: PrismaService) =>
        new StoredInstitutionSetupAuthority(prisma),
      inject: [PrismaService],
    },
    {
      provide: INSTITUTION_ACTIVATION_SOURCE,
      useValue: SETUP_ACTIVATION_SOURCE,
    },
  ],
  exports: [OrganizationInstitutionPolicyService],
})
export class OrganizationInstitutionsModule {}
