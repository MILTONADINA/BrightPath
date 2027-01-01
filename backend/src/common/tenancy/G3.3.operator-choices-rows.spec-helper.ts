/**
 * INV-TENANCY-099: rows of the operator screens' list reads (feature 08
 * FR-013). A live roster entry and stored grant decide them, never the tenant
 * of the caller; a support session is refused first.
 */
import { OperatorChoicesController } from '../../cohort-profiles/operator-choices.controller';
import { OperatorChoicesService } from '../../cohort-profiles/operator-choices.service';
import { COHORT_PROFILE_LIFECYCLE_AUTHORITY } from '../../cohort-profiles/cohort-profile-lifecycle.port';
import { COHORT_PROFILE_STEP_UP } from '../../cohort-profiles/cohort-profiles-capability.port';
import { CohortMembershipLifecycleService } from '../../cohort-profiles/cohort-membership-lifecycle.service';
import { RosterCohortProfileLifecycleAuthority } from '../../cohort-profiles/cohort-membership-roster.authority';
import { CohortMembershipSignedChangeService } from '../../cohort-profiles/cohort-membership-signed-change.service';
import { CohortMembershipsController } from '../../cohort-profiles/cohort-memberships.controller';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import {
  ADMIN_A,
  PRINCIPAL_A1,
  TENANT_A,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { ErrorCode } from '../errors/error-codes';
import {
  fromModule,
  IMPERSONATED,
  outcome,
  requireGuard,
  requireHandler,
  SESSION_ID,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const PLATFORM_OPERATOR: Extra = {
  user: { sub: PRINCIPAL_A1, tenant_id: null, sessionId: SESSION_ID },
};

/** The signed changes of one draft (FR-013 AC5): the drafter or approver. */
const proveSignedChanges: Prover = async (route) => {
  requireHandler(route, CohortMembershipsController, 'signedChanges');
  const held = new Set([PRINCIPAL_A1]);
  let reads = 0;
  const holds = (_s: string, _f: string, who: string) =>
    Promise.resolve(held.has(who));
  const service = await fromModule(
    CohortMembershipSignedChangeService,
    {
      cohort_membership_drafts: {
        findFirst: ({ where }: { where: { tenant_id: string } }) => {
          reads += 1;
          return Promise.resolve(
            where.tenant_id === TENANT_A
              ? { id: where.tenant_id, tenant_id: TENANT_A }
              : null,
          );
        },
      },
    },
    [
      {
        provide: RosterCohortProfileLifecycleAuthority,
        useValue: {
          isNamedDrafter: holds,
          isNamedApprover: holds,
          target: () => null,
        },
      },
    ],
  );
  const controller = await fromModule(CohortMembershipsController, {}, [
    { provide: COHORT_PROFILE_LIFECYCLE_AUTHORITY, useValue: {} },
    { provide: COHORT_PROFILE_STEP_UP, useValue: {} },
    { provide: CohortMembershipLifecycleService, useValue: {} },
    { provide: CohortMembershipSignedChangeService, useValue: service },
  ]);
  const decide = async (
    extra: Extra = PLATFORM_OPERATOR,
    tenant: string = TENANT_A,
  ) => {
    reads = 0;
    const req = sessionRequest(route, extra) as never;
    const answer = await outcome(() =>
      controller.signedChanges(
        req,
        { draftId: TENANT_A },
        { tenant_id: tenant },
      ),
    );
    return `${answer} reads=${reads}`;
  };
  const actual: Record<string, string> = {
    positive: await decide(),
    otherTenantDraft: await decide(PLATFORM_OPERATOR, ADMIN_A),
    impersonated: await decide(IMPERSONATED),
  };
  held.clear();
  actual.afterRevocation = await decide();
  return {
    actual,
    expected: {
      positive: 'ADMIT reads=1',
      otherTenantDraft: `404 ${ErrorCode.RESOURCE_NOT_FOUND} reads=1`,
      impersonated: '403 reads=0',
      afterRevocation: `403 ${ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED} reads=0`,
    },
  };
};

export const proveOperatorChoices: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  if (route.binding.endsWith('/signed-changes'))
    return proveSignedChanges(route);
  const list = (['schools', 'profiles', 'cohorts'] as const).find((name) =>
    route.binding.endsWith(`/${name}`),
  )!;
  requireHandler(route, OperatorChoicesController, list);
  const held = new Set([PRINCIPAL_A1]);
  let reads = 0;
  const rows = () => {
    reads += 1;
    return Promise.resolve([]);
  };
  const service = await fromModule(
    OperatorChoicesService,
    {
      tenants: { findMany: rows },
      release_manifests: { findMany: rows },
      release_authority_cohort_revisions: { findMany: rows },
    },
    [
      {
        provide: RosterCohortProfileLifecycleAuthority,
        useValue: { target: () => ({ targetKey: 'test' }) },
      },
      {
        provide: AuthoritySourceResolver,
        useValue: {
          holdsAsOperator: (who: string) => Promise.resolve(held.has(who)),
        },
      },
    ],
  );
  const controller = await fromModule(OperatorChoicesController, {}, [
    { provide: OperatorChoicesService, useValue: service },
  ]);
  const decide = async (extra: Extra = PLATFORM_OPERATOR) => {
    reads = 0;
    const req = sessionRequest(route, extra) as never;
    const answer = await outcome(() => controller[list](req, {}));
    return `${answer} reads=${reads}`;
  };
  const actual: Record<string, string> = {
    positive: await decide(),
    schoolAdministrator: await decide({
      user: { sub: ADMIN_A, tenant_id: TENANT_A },
    }),
    impersonated: await decide(IMPERSONATED),
  };
  held.clear();
  actual.afterRevocation = await decide();
  const refused = `403 ${ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED} reads=0`;
  return {
    actual,
    expected: {
      positive: 'ADMIT reads=1',
      schoolAdministrator: refused,
      impersonated: '403 reads=0',
      afterRevocation: refused,
    },
  };
};
