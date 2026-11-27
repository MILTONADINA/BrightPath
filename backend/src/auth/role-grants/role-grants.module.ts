import { Module } from '@nestjs/common';
import { RoleGrantsController } from './role-grants.controller';
import { RoleGrantsService } from './role-grants.service';
import { RoleGrantResolver } from './role-grant.resolver';
import {
  RoleGrantCohortProfilesGrants,
  RoleGrantTenancyLifecycleGrants,
} from './role-grant-module-adapters';

/** OWNER-GRANT-001 Option A role grants on the FEATURE-30 grant store. */
@Module({
  controllers: [RoleGrantsController],
  providers: [
    RoleGrantsService,
    RoleGrantResolver,
    RoleGrantTenancyLifecycleGrants,
    RoleGrantCohortProfilesGrants,
  ],
  exports: [
    RoleGrantResolver,
    RoleGrantTenancyLifecycleGrants,
    RoleGrantCohortProfilesGrants,
  ],
})
export class RoleGrantsModule {}
