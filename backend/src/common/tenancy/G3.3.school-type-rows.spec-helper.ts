/**
 * INV-TENANCY-099 rows decided by the recorded tenant owner (feature 24 SV-8):
 * the real RolesGuard, the handler, the real lifecycle authority, grant adapter
 * and source resolver over an owner record the double reads with the tenant the
 * backend sends. The step-up is a stand-in; the HTTP spec runs the real one.
 */
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
  SCHOOL_NOMINATION_SOURCE,
  TENANT_OWNER_RECORD_SOURCE,
  TENANT_OWNER_STEP_UP_SOURCE,
} from '../../auth/role-grants/authority-source.ports';
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import { RoleGrantTenancyLifecycleGrants } from '../../auth/role-grants/role-grant-module-adapters';
import { RoleGrantResolver } from '../../auth/role-grants/role-grant.resolver';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { PrismaTenantOwnerRecords } from '../../auth/role-grants/tenant-owner-records.store';
import { RolesGuard } from '../../auth/roles.guard';
import { PrismaService } from '../../prisma/prisma.service';
import {
  SchoolInstitutionTypeController,
  SchoolTypeOwnerGuard,
} from '../../tenancy-lifecycle/school-institution-type.controller';
import { SchoolInstitutionTypeService } from '../../tenancy-lifecycle/school-institution-type.service';
import {
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
} from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import {
  ADMIN_A,
  LEAF_A1,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { ErrorCode } from '../errors/error-codes';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  IMPERSONATED,
  liveSnapshotPrisma,
  outcome,
  requireGuard,
  requireHandler,
  SESSION_ID,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const NOT_GRANTED = `403 ${ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED}`;

export const proveSchoolTypeOwner: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  requireGuard(route, SchoolTypeOwnerGuard);
  requireHandler(route, SchoolInstitutionTypeController, 'list', 'pick');
  const lists = route.handler.name === 'list';
  const records: Record<string, unknown>[] = [];
  const prisma = liveSnapshotPrisma(TENANT_A, {
    user_roles: table([], []),
    profiles: {
      findUnique: () =>
        Promise.resolve({
          tenant_id: TENANT_A,
          organization_id: null,
          status: 'active',
          updated_at: null,
          must_change_password: false,
        }),
      findFirst: ({ where }: { where: { tenant_id: string } }) =>
        Promise.resolve(
          where.tenant_id === TENANT_A
            ? { tenant_id: TENANT_A, status: 'active', archived_at: null }
            : null,
        ),
    },
    organizations: {
      findFirst: () => Promise.resolve(null),
      findMany: () => Promise.resolve([]),
    },
    schools: table([], []),
    tenant_owner_records: {
      findFirst: ({ where }: { where: { tenant_id: string } }) =>
        Promise.resolve(
          records.find((r) => r.tenant_id === where.tenant_id) ?? null,
        ),
    },
  });
  const own = (ownerPersonId: string, ended: Date | null = null) =>
    records.splice(0, records.length, {
      tenant_id: TENANT_A,
      owner_person_id: ownerPersonId,
      source: 'SELF_SIGNUP',
      recorded_at: new Date('2020-01-01T00:00:00.000Z'),
      ended_at: ended,
    });
  const decide = async (extra: Extra = {}, stepped = true) => {
    let target = '';
    const roles = await fromModule(RolesGuard, prisma);
    const authority = await fromModule(TenancyLifecycleAuthority, prisma, [
      RoleGrantTenancyLifecycleGrants,
      RoleGrantResolver,
      AuthoritySourceResolver,
      {
        provide: TENANCY_LIFECYCLE_GRANTS,
        useExisting: RoleGrantTenancyLifecycleGrants,
      },
      {
        provide: TENANCY_LIFECYCLE_STEP_UP,
        useValue: { hasFreshElevation: () => Promise.resolve(false) },
      },
      {
        provide: TENANT_OWNER_RECORD_SOURCE,
        useValue: new PrismaTenantOwnerRecords(
          prisma as object as PrismaService,
        ),
      },
      {
        provide: TENANT_OWNER_STEP_UP_SOURCE,
        useValue: {
          latestStepUp: (
            personId: string,
            tenantId: string,
            capability: string,
            _tx: unknown,
            acting: { now: Date },
          ) =>
            Promise.resolve(
              stepped
                ? {
                    personId,
                    tenantId,
                    capability,
                    factor: 'TOTP',
                    verifiedAt: acting.now,
                    expiresAt: new Date(acting.now.getTime() + 1),
                  }
                : null,
            ),
        },
      },
      { provide: SCHOOL_NOMINATION_SOURCE, useValue: {} },
      { provide: OPERATOR_ROSTER_SOURCE, useValue: {} },
      { provide: OPERATOR_ROSTER_MARK, useValue: {} },
    ]);
    const reach = (actor: string | { tenantId: string }) => {
      target = typeof actor === 'string' ? actor : actor.tenantId;
      return Promise.resolve({});
    };
    const controller = await fromModule(SchoolInstitutionTypeController, {}, [
      { provide: TenancyLifecycleAuthority, useValue: authority },
      {
        provide: SchoolInstitutionTypeService,
        useValue: { list: reach, pick: reach },
      },
    ]);
    const req = sessionRequest(route, extra) as never;
    return outcome(
      async () => {
        await roles.canActivate(routeContext(route, req));
        await new SchoolTypeOwnerGuard(authority).canActivate(
          routeContext(route, req),
        );
        return lists
          ? controller.list({}, req)
          : controller.pick(LEAF_A1, {} as never, req, 'key-1');
      },
      () => `ADMIT:${target}`,
    );
  };
  own(PRINCIPAL_A1);
  const actual: Record<string, string> = {
    positive: await decide(),
    impersonated: await decide(IMPERSONATED),
    withoutStepUp: await decide({}, false),
    foreignTenant: await decide({
      user: { sub: PRINCIPAL_A1, tenant_id: TENANT_B, sessionId: SESSION_ID },
    }),
    beforeRevocation: await decide(),
  };
  own(PRINCIPAL_A1, new Date('2021-01-01T00:00:00.000Z'));
  actual.recordEnded = await decide();
  own(ADMIN_A);
  actual.anotherOwner = await decide();
  const admit = `ADMIT:${TENANT_A}`;
  // With no role label the role gate is what refuses a person who is not the owner.
  const refused = '403';
  return {
    actual,
    expected: {
      positive: admit,
      impersonated: '403',
      withoutStepUp: NOT_GRANTED,
      foreignTenant: NOT_GRANTED,
      beforeRevocation: admit,
      recordEnded: refused,
      anotherOwner: refused,
    },
  };
};
