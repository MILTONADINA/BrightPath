import { Module } from '@nestjs/common';
import { RoleGrantsController } from './role-grants.controller';
import { RoleGrantsService } from './role-grants.service';
import { RoleGrantResolver } from './role-grant.resolver';
import {
  RoleGrantCohortProfilesGrants,
  RoleGrantTenancyLifecycleGrants,
} from './role-grant-module-adapters';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
  SCHOOL_NOMINATION_SOURCE,
  TENANT_OWNER_RECORD_SOURCE,
  TENANT_OWNER_STEP_UP_SOURCE,
} from './authority-source.ports';
import { AuthoritySourceResolver } from './authority-source.resolver';
import { ManifestTransitionAuthority } from './manifest-transition-authority';
import { OperatorRosterInstallation } from './operator-roster-installation.service';
import { PrismaOperatorRosterMark } from './operator-roster-mark.store';
import { InstalledOperatorRosterSource } from './operator-roster.source';
import { SchoolApproverNominationSource } from './school-approver-nomination.source';
import { SessionElevationTenantOwnerStepUp } from './session-elevation-owner-step-up';
import { PrismaTenantOwnerRecords } from './tenant-owner-records.store';

/** OWNER-GRANT-001 Option A role grants on the FEATURE-30 grant store. */
@Module({
  controllers: [RoleGrantsController],
  providers: [
    RoleGrantsService,
    RoleGrantResolver,
    RoleGrantTenancyLifecycleGrants,
    RoleGrantCohortProfilesGrants,
    // Feature 30 FR-046: each port refuses until its record owner binds it.
    // FR-070: school-named capabilities read the stored approver nominations.
    {
      provide: SCHOOL_NOMINATION_SOURCE,
      useClass: SchoolApproverNominationSource,
    },
    // FR-074: the live owner record of the asked tenant.
    { provide: TENANT_OWNER_RECORD_SOURCE, useClass: PrismaTenantOwnerRecords },
    // FR-049: admits only an elevation of the acting session; no owner record,
    // no authority.
    {
      provide: TENANT_OWNER_STEP_UP_SOURCE,
      useClass: SessionElevationTenantOwnerStepUp,
    },
    // FR-092: the installed signed roster; absent or unverified refuses.
    {
      provide: OPERATOR_ROSTER_SOURCE,
      useClass: InstalledOperatorRosterSource,
    },
    // FR-056: durable and shared, so an older roster stays refused.
    { provide: OPERATOR_ROSTER_MARK, useClass: PrismaOperatorRosterMark },
    AuthoritySourceResolver,
    ManifestTransitionAuthority,
    // FR-099: the installed roster's order is recorded when a process starts.
    OperatorRosterInstallation,
  ],
  exports: [
    AuthoritySourceResolver,
    ManifestTransitionAuthority,
    RoleGrantResolver,
    RoleGrantTenancyLifecycleGrants,
    RoleGrantCohortProfilesGrants,
  ],
})
export class RoleGrantsModule {}
