import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { StoredSchoolCapabilityGuard } from '../../auth/role-grants/stored-school-capability.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  outcome,
  requireGuard,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const DUTIES: readonly (readonly [RegExp, string])[] = [
  [/\/enrolments/, 'tertiary.enrolment.create'],
  [/^POST .*\/academic-periods\/versions$/, 'tertiary.academic_period.publish'],
  [/\/academic-periods/, 'tertiary.academic_period.draft'],
  [/\/policy-drafts/, 'tertiary.policy.publish'],
  [/\/offering-drafts|\/admission-programmes/, 'tertiary.programme.publish'],
  [
    /\/programme-offerings|\/applicants|\/applications$/,
    'tertiary.application.submit',
  ],
  [/\/decisions$|\/admissions\/cases/, 'tertiary.application.review'],
  [/\/offers\/:id\/responses$/, 'tertiary.offer.respond'],
];

function capabilityOf(binding: string): string {
  const found = DUTIES.find(([pattern]) => pattern.test(binding));
  if (!found) throw new Error(`no duty recorded for ${binding}`);
  return found[1];
}

/** J094: the grant guard decides a set of schools; the handler narrows it to the requested one. */
export const proveTertiarySchool: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, StoredSchoolCapabilityGuard);
  const capability = capabilityOf(route.binding);
  let revoked = false;
  const guard = await fromModule(StoredSchoolCapabilityGuard, {
    organizations: { findFirst: () => ({ id: 'school' }) },
    profiles: { findFirst: () => ({ status: 'active', archived_at: null }) },
    access_grants: {
      findMany: ({ where }: { where: Record<string, unknown> }) =>
        where.tenant_id === 'tenant' &&
        where.principal_id === 'holder' &&
        (!where.organization_id || where.organization_id === 'school') &&
        (where.role || JSON.stringify(where).includes(capability))
          ? [{ id: 'grant', organization_id: 'school', mfa_condition: 'NONE' }]
          : [],
    },
    access_grant_revocations: {
      findMany: () => (revoked ? [{ grant_id: 'grant' }] : []),
    },
  });
  const decide = async (
    tenantId = 'tenant',
    support = false,
    school = 'school',
  ) => {
    const req: Record<string, unknown> & {
      organizationScope?: { tenantWide: boolean; organizationIds: string[] };
    } = {
      user: {
        sub: 'holder',
        tenant_id: tenantId,
        actorSub: support ? 'support' : undefined,
      },
      body: { organization_id: school },
      query: { organization_id: school },
    };
    const snapshot = {
      kind: 'request',
      subjectId: 'holder',
      tenantId,
      leafSchoolId: 'school',
      userActive: true,
      tenantActive: true,
      subscriptionActive: true,
      revoked: false,
      assurance: 'aal2' as const,
      capabilities: new Set<string>(),
      takenAt: new Date().toISOString(),
      mfa: { sessionProven: true },
    };
    attachSnapshot(req, snapshot);
    return outcome(
      () => guard.canActivate(routeContext(route, req)),
      () => {
        const scope = req.organizationScope;
        if (
          !scope ||
          scope.tenantWide ||
          scope.organizationIds.join() !== 'school'
        )
          return 'WRONG_SCOPE';
        return scope.organizationIds.includes(school) ? 'ADMIT' : 'OUTSIDE';
      },
    );
  };
  const positive = await decide();
  const sibling = await decide('tenant', false, 'other');
  const foreign = await decide('foreign');
  const support = await decide('tenant', true);
  revoked = true;
  return {
    actual: { positive, sibling, foreign, support, revoked: await decide() },
    expected: {
      positive: 'ADMIT',
      sibling: 'OUTSIDE',
      foreign: '403',
      support: '403',
      revoked: '403',
    },
  };
};
