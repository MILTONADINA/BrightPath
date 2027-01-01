import type { Provider } from '@nestjs/common';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { RoleGrantTenancyLifecycleGrants } from '../auth/role-grants/role-grant-module-adapters';
import { RoleGrantResolver } from '../auth/role-grants/role-grant.resolver';
import { TENANCY_LIFECYCLE_GRANTS } from '../tenancy-lifecycle/tenancy-lifecycle-authority.port';

/** The real grant source of the tenancy module, for the plan screens journey. */
export const planScreensGrants: Provider[] = [
  RoleGrantResolver,
  {
    provide: TENANCY_LIFECYCLE_GRANTS,
    useFactory: (grants: RoleGrantResolver, sources: AuthoritySourceResolver) =>
      new RoleGrantTenancyLifecycleGrants(grants, sources),
    inject: [RoleGrantResolver, AuthoritySourceResolver],
  },
];
