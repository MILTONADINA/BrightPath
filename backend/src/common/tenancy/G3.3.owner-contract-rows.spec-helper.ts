/**
 * INV-TENANCY-099: the tenant owner's contract read (feature 36 J108). The real
 * handler and authority-source resolver decide with `tenant.lifecycle.read`; the
 * owner records, the step-up and the contract query are doubles.
 */
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import {
  grantStoreFake,
  seedOperator,
} from '../../auth/role-grants/role-grants.spec-helper';
import { PrismaTenantOwnerRecords } from '../../auth/role-grants/tenant-owner-records.store';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { OwnerContractController } from '../../platform/owner-contract.controller';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import {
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

/** Accounts of tenant A or elsewhere that are not its recorded owner. */
const ADMINISTRATOR = '3c000000-0000-4000-8000-00000000003c';
const OWNER_B = '3d000000-0000-4000-8000-00000000003d';
const OPERATOR = '3e000000-0000-4000-8000-00000000003e';

interface Attempt {
  person?: string;
  tenant?: string;
  impersonated?: boolean;
  ended?: boolean;
  noStepUp?: boolean;
}

export const proveOwnerContractRead: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireHandler(route, OwnerContractController, 'read');

  const decide = async (attempt: Attempt = {}) => {
    const person = attempt.person ?? PRINCIPAL_A1;
    const tenant = attempt.tenant ?? TENANT_A;
    const owners: Record<string, string> = {
      [TENANT_A]: PRINCIPAL_A1,
      [TENANT_B]: OWNER_B,
    };
    const asked: unknown[] = [];
    const prisma = liveSnapshotPrisma(tenant, {
      user_roles: {
        findMany: () =>
          Promise.resolve(
            person === ADMINISTRATOR ? [{ role: 'school_administrator' }] : [],
          ),
      },
      tenant_owner_records: {
        findFirst: (a: { where: { tenant_id: string } }) =>
          Promise.resolve(
            attempt.ended
              ? null
              : {
                  tenant_id: a.where.tenant_id,
                  owner_person_id: owners[a.where.tenant_id],
                  recorded_at: new Date(0),
                  ended_at: null,
                },
          ),
      },
    }) as object as PrismaService;
    Object.assign((prisma as unknown as { profiles: object }).profiles, {
      findFirst: () =>
        Promise.resolve({
          tenant_id: tenant,
          status: 'active',
          archived_at: null,
        }),
    });
    // The operator holds a LIVE platform grant; it must open nothing here.
    const store = grantStoreFake();
    seedOperator(store, {
      principal_id: OPERATOR,
      operations: ['saas.catalog.manage', 'saas.catalog.approve'],
    });
    Object.assign(prisma as object, {
      access_grants: (store as unknown as { access_grants: unknown })
        .access_grants,
      $queryRaw: (_sql: TemplateStringsArray, ...values: unknown[]) => {
        // The tenants the query was bound to; its page bounds are no authority.
        asked.push(
          ...values.filter(
            (value) =>
              typeof value === 'string' && /^[0-9a-f-]{36}$/.test(value),
          ),
        );
        return Promise.resolve([]);
      },
    });
    const sources = new AuthoritySourceResolver(
      prisma,
      undefined,
      new PrismaTenantOwnerRecords(prisma),
      {
        latestStepUp: (personId, tenantId, capability) =>
          Promise.resolve(
            attempt.noStepUp
              ? null
              : {
                  personId,
                  tenantId,
                  capability,
                  factor: 'TOTP' as const,
                  verifiedAt: new Date(Date.now() - 1000),
                  expiresAt: new Date(Date.now() + 60_000),
                },
          ),
      },
    );
    const extra: Extra = attempt.impersonated ? IMPERSONATED : {};
    const request = sessionRequest(route, {
      user: { sub: person, tenant_id: tenant, sessionId: SESSION_ID },
      // A tenant named by the request must never be the one read.
      query: { tenant_id: TENANT_A },
      ...extra,
    });
    const controller = new OwnerContractController(sources, prisma);
    const answer = await outcome(async () => {
      await controller.read(request as never, {});
      return true;
    });
    const read = asked.length === 0 ? 'none' : asked.join(',');
    return `${answer} read=${read}`;
  };

  return {
    actual: {
      positive: await decide(),
      formerOwner: await decide({ ended: true }),
      administrator: await decide({ person: ADMINISTRATOR }),
      otherTenantsOwner: await decide({ person: OWNER_B }),
      platformOperator: await decide({ person: OPERATOR }),
      otherTenantsOwnerAtHome: await decide({
        person: OWNER_B,
        tenant: TENANT_B,
      }),
      impersonated: await decide({ impersonated: true }),
      withoutStepUp: await decide({ noStepUp: true }),
    },
    expected: {
      positive: `ADMIT read=${TENANT_A}`,
      formerOwner: '403 read=none',
      administrator: '403 read=none',
      otherTenantsOwner: '403 read=none',
      platformOperator: '403 read=none',
      // Their own session reads their own tenant, whatever the request names.
      otherTenantsOwnerAtHome: `ADMIT read=${TENANT_B}`,
      impersonated: '403 read=none',
      withoutStepUp: '403 AUTH.ELEVATION.REQUIRED read=none',
    },
  };
};
