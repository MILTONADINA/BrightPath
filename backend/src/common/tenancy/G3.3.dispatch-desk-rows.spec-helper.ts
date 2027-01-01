/**
 * INV-TENANCY-099: the send screen's four reads (feature 09 FR-023). The real
 * CommDispatchDeskGuard and the real stored grant reader run over a double that
 * applies the where the backend sends.
 */
import type { ExecutionContext } from '@nestjs/common';
import { matches } from '../../auth/role-grants/named-grant-route.spec-helper';
import * as secondFactor from '../../auth/role-grants/session-second-factor';
import { CommDispatchDeskGuard } from '../../communication/dispatch-desk/comm-dispatch-desk-access.helper';
import { COMM_CAPABILITY_GRANTS } from '../../communication/outbox/comm-capability-grants';
import { StoredCommCapabilityGrants } from '../../communication/outbox/comm-stored-grants';
import {
  ADMIN_A,
  LEAF_A1,
  LEAF_A2,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import {
  fromModule,
  requireGuard,
  type Prover,
} from './G3.3.row-kit.spec-helper';

type Where = Record<string, unknown>;

function store(tenant: string, school: string) {
  const revoked: string[] = [];
  const grants = ['teacher', null].map((role, i) => ({
    id: `desk-${i}`,
    tenant_id: tenant,
    organization_id: school,
    principal_id: PRINCIPAL_A1,
    scope_kind: 'SCHOOL',
    status: 'ACTIVE',
    role,
    operations: role ? [] : ['communication.dispatch'],
    purposes: [],
    delegable: false,
    mfa_condition: 'REQUIRED',
    effective_from: new Date(0),
    effective_to: null,
  }));
  const prisma = {
    organizations: { findFirst: () => Promise.resolve({ id: school }) },
    profiles: {
      findFirst: () => Promise.resolve({ status: 'active', archived_at: null }),
    },
    access_grants: {
      findMany: ({ where }: { where: Where }) =>
        Promise.resolve(grants.filter((g) => matches(g, where))),
    },
    access_grant_revocations: {
      findMany: () =>
        Promise.resolve(revoked.map((grant_id) => ({ grant_id }))),
    },
  };
  return { prisma, revoke: () => revoked.push('desk-0', 'desk-1') };
}

export const proveDispatchDesk: Prover = async (route) => {
  requireGuard(route, CommDispatchDeskGuard);
  // The session's factor is proved elsewhere (the route spec); here it holds.
  const proven = jest
    .spyOn(secondFactor, 'sessionFactorProven')
    .mockReturnValue(true);
  const decide = async (
    world: ReturnType<typeof store>,
    school = LEAF_A1,
    user: Where = {},
  ) => {
    const guard = await fromModule(CommDispatchDeskGuard, world.prisma, [
      { provide: COMM_CAPABILITY_GRANTS, useClass: StoredCommCapabilityGrants },
    ]);
    const request = {
      user: { sub: PRINCIPAL_A1, tenant_id: TENANT_A, ...user },
      query: { organization_id: school },
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    try {
      await guard.canActivate(context);
      return 'ADMIT';
    } catch {
      return 'REFUSE';
    }
  };
  try {
    const live = store(TENANT_A, LEAF_A1);
    const positive = await decide(live);
    live.revoke();
    return {
      actual: {
        positive,
        sibling: await decide(store(TENANT_A, LEAF_A1), LEAF_A2),
        foreignTenant: await decide(store(TENANT_B, LEAF_A1)),
        impersonated: await decide(store(TENANT_A, LEAF_A1), LEAF_A1, {
          actorSub: ADMIN_A,
          impersonationSessionId: 'imp-1',
        }),
        revoked: await decide(live),
      },
      expected: {
        positive: 'ADMIT',
        sibling: 'REFUSE',
        foreignTenant: 'REFUSE',
        impersonated: 'REFUSE',
        revoked: 'REFUSE',
      },
    };
  } finally {
    proven.mockRestore();
  }
};
