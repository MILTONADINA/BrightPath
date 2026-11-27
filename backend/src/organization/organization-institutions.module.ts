import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import {
  DEFAULT_INSTITUTION_SETUP_GRANTS,
  INSTITUTION_SETUP_GRANTS,
} from '../common/capabilities/institution-model-setup.capabilities';
import {
  DEFAULT_INSTITUTION_ACTIVATION_SOURCE,
  INSTITUTION_ACTIVATION_SOURCE,
} from './organization-activation-applicability.helper';
import { OrganizationInstitutionsController } from './organization-institutions.controller';
import { OrganizationInstitutionsService } from './organization-institutions.service';
import { OrganizationInstitutionsTaxonomyService } from './organization-institutions-taxonomy.service';
import { OrganizationInstitutionPolicyController } from './organization-institution-policy.controller';
import { OrganizationInstitutionPolicyService } from './organization-institution-policy.service';

/**
 * Feature 62 institution setup: FR-003 (taxonomy never enables), FR-004 (one
 * school leaf per institution), FR-005 (policy by subject and relationship) and
 * FR-021 (activation applicability). Grants and the release-profile source are
 * the deny-by-default values until an owner decision / signed profile replaces
 * these providers.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    OrganizationInstitutionsController,
    OrganizationInstitutionPolicyController,
  ],
  providers: [
    OrganizationInstitutionsService,
    OrganizationInstitutionsTaxonomyService,
    OrganizationInstitutionPolicyService,
    {
      provide: INSTITUTION_SETUP_GRANTS,
      useValue: DEFAULT_INSTITUTION_SETUP_GRANTS,
    },
    {
      provide: INSTITUTION_ACTIVATION_SOURCE,
      useValue: DEFAULT_INSTITUTION_ACTIVATION_SOURCE,
    },
  ],
  exports: [OrganizationInstitutionPolicyService],
})
export class OrganizationInstitutionsModule {}
