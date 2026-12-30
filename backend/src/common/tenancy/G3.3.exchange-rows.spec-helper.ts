/** INV-TENANCY-099: the exchange catalogue rows (feature 74 FR-011..FR-013). */
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import {
  ADMIN,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  at,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { approverOperation } from '../../approver-grants/approver-families';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  ExchangeMappingApproverGuard,
  ExchangePlatformCatalogueGuard,
} from '../../export/provider-data-exchange-catalogue.guard';
import { asPrisma } from '../testing/prisma-double.spec-helper';
import { outcome, requireGuard, type Prover } from './G3.3.row-kit.spec-helper';

interface Attempt {
  tenant?: string | null;
  school?: string;
  impersonated?: boolean;
  revoked?: boolean;
  ungranted?: boolean;
}

const context = (req: object) => new ExecutionContextHost([req]);
const request = (sub: string, attempt: Attempt, tenant: string | null) => ({
  user: {
    sub,
    tenant_id: attempt.tenant === undefined ? tenant : attempt.tenant,
    ...(attempt.impersonated ? { actorSub: OTHER } : {}),
  },
  params: { organizationId: attempt.school ?? SCHOOL },
});

async function answers(
  cases: Record<string, Attempt>,
  decide: (attempt: Attempt) => Promise<string>,
) {
  const actual: Record<string, string> = {};
  for (const [name, attempt] of Object.entries(cases))
    actual[name] = await decide(attempt);
  return actual;
}

export const proveExchangePlatformCatalogue: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, ExchangePlatformCatalogueGuard);
  const decide = (attempt: Attempt) => {
    const w = world();
    w.db.profiles.rows.push({ id: PERSON, tenant_id: null, status: 'active' });
    const id = 'platform-grant';
    if (!attempt.ungranted)
      w.db.access_grants.rows.push({
        id,
        tenant_id: null,
        organization_id: null,
        scope_kind: 'PLATFORM',
        role: 'platform_operator',
        principal_id: PERSON,
        status: 'ACTIVE',
        effective_from: at(-1),
        effective_to: at(1),
      });
    if (attempt.revoked)
      w.db.platform_grant_revocations.rows.push({ grant_id: id });
    const profiles = {
      ...w.db.profiles,
      findUnique: ({ where }: { where: { id: string } }) =>
        Promise.resolve(
          w.db.profiles.rows.findLast((row) => row.id === where.id) ?? null,
        ),
    };
    const guard = new ExchangePlatformCatalogueGuard(
      asPrisma({ ...w.db, profiles }),
    );
    return outcome(() =>
      guard.canActivate(context(request(PERSON, attempt, null))),
    );
  };
  return {
    actual: await answers(
      {
        positive: {},
        tenantBound: { tenant: TENANT },
        noGrant: { ungranted: true },
        impersonated: { impersonated: true },
        afterRevocation: { revoked: true },
      },
      decide,
    ),
    expected: {
      positive: 'ADMIT',
      tenantBound: '403',
      noGrant: '403',
      impersonated: '403',
      afterRevocation: '403',
    },
  };
};

export const proveExchangeMappingApprover: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, ExchangeMappingApproverGuard);
  const decide = (attempt: Attempt) => {
    const w = world();
    w.nominated({
      principal_id: ADMIN,
      operations: [approverOperation('exchange.external_identifiers')],
    });
    if (attempt.revoked)
      for (const grant of w.db.access_grants.rows)
        w.db.access_grant_revocations.rows.push({
          grant_id: grant.id,
          tenant_id: TENANT,
          organization_id: SCHOOL,
        });
    const req = request(ADMIN, attempt, TENANT);
    const guard = new ExchangeMappingApproverGuard(
      new NamedApproverService(asPrisma(w.db), req),
    );
    return outcome(() => guard.canActivate(context(req)));
  };
  return {
    actual: await answers(
      {
        positive: {},
        siblingSchool: { school: SIBLING },
        foreignTenant: { tenant: FOREIGN },
        impersonated: { impersonated: true },
        afterRevocation: { revoked: true },
      },
      decide,
    ),
    expected: {
      positive: 'ADMIT',
      siblingSchool: '403',
      foreignTenant: '403',
      impersonated: '403',
      afterRevocation: '403',
    },
  };
};
