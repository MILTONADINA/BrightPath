import { Module } from '@nestjs/common';
import { RoleGrantsController } from './role-grants.controller';
import { RoleGrantsService } from './role-grants.service';
import { RoleGrantResolver } from './role-grant.resolver';
import {
  RoleGrantCohortProfilesGrants,
  RoleGrantTenancyLifecycleGrants,
} from './role-grant-module-adapters';
import {
  NoOperatorRoster,
  NoOperatorRosterMark,
  NoSchoolNominations,
  NoTenantOwnerRecords,
  NoTenantOwnerStepUp,
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
  SCHOOL_NOMINATION_SOURCE,
  TENANT_OWNER_RECORD_SOURCE,
  TENANT_OWNER_STEP_UP_SOURCE,
} from './authority-source.ports';
import { AuthoritySourceResolver } from './authority-source.resolver';

/** OWNER-GRANT-001 Option A role grants on the FEATURE-30 grant store. */
@Module({
  controllers: [RoleGrantsController],
  providers: [
    RoleGrantsService,
    RoleGrantResolver,
    RoleGrantTenancyLifecycleGrants,
    RoleGrantCohortProfilesGrants,
    // Feature 30 FR-046: each port refuses until its record owner binds it.
    { provide: SCHOOL_NOMINATION_SOURCE, useClass: NoSchoolNominations },
    { provide: TENANT_OWNER_RECORD_SOURCE, useClass: NoTenantOwnerRecords },
    { provide: TENANT_OWNER_STEP_UP_SOURCE, useClass: NoTenantOwnerStepUp },
    { provide: OPERATOR_ROSTER_SOURCE, useClass: NoOperatorRoster },
    { provide: OPERATOR_ROSTER_MARK, useClass: NoOperatorRosterMark },
    AuthoritySourceResolver,
  ],
  exports: [
    AuthoritySourceResolver,
    RoleGrantResolver,
    RoleGrantTenancyLifecycleGrants,
    RoleGrantCohortProfilesGrants,
  ],
})
export class RoleGrantsModule {}
