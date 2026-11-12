import { AdmissionsCapability } from '../../common/capabilities/admissions.capabilities';
import { later } from './admissions-later';
import {
  ActorOrganizationScope,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
} from '../../common/organization-scope.helper';
import { UserRole } from '../../auth/roles.decorator';
import {
  ADMISSIONS_CAPABILITY_GRANTS,
  AdmissionsCapabilityGrantSource,
  AdmissionsSchoolScope,
} from '../admissions-school-scope.helper';

/**
 * Test double for the `user_roles` reader. It answers only rows of the tenant the
 * caller asked for, so a foreign tenant sees no authority, exactly as the database
 * would.
 */
export function userRolesDouble(
  tenantId: string,
  rows: ReadonlyArray<{ role: string; organization_id: string | null }>,
) {
  return {
    findMany: (args: {
      where?: { tenant_id?: string; user_id?: string };
      take?: number;
    }) => later(() => (args.where?.tenant_id === tenantId ? [...rows] : [])),
  };
}

/** The one read the stand-in grant source needs from a spec's Prisma double. */
export interface UserRolesReader {
  user_roles: ReturnType<typeof userRolesDouble>;
}

/**
 * A stand-in grant source for specs: it treats the double's ADMIN and REGISTRAR
 * rows as grants of every admissions capability, or only of `only` when given.
 * Production binds the deny-all source until OWNER-GRANT-001 is decided.
 */
export function grantsFromUserRoles(
  prisma: UserRolesReader,
  only?: readonly AdmissionsCapability[],
): AdmissionsCapabilityGrantSource {
  return {
    grantedScope: async (
      tenantId,
      actorId,
      capability,
    ): Promise<ActorOrganizationScope | null> => {
      if (only && !only.includes(capability)) return null;
      const rows = roleRowsAuthorizingCapabilities(
        await prisma.user_roles.findMany({
          where: { tenant_id: tenantId, user_id: actorId },
          take: 100,
        }),
        [UserRole.ADMIN, UserRole.REGISTRAR],
      );
      return rows.length > 0 ? scopeFromRoleRows(rows) : null;
    },
  };
}

/** Providers every admissions spec adds so the real AdmissionsSchoolScope runs. */
export function admissionsScopeProviders(
  prisma: UserRolesReader,
  only?: readonly AdmissionsCapability[],
) {
  return [
    AdmissionsSchoolScope,
    {
      provide: ADMISSIONS_CAPABILITY_GRANTS,
      useValue: grantsFromUserRoles(prisma, only),
    },
  ];
}
