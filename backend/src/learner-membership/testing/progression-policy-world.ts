import { randomUUID } from 'node:crypto';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { approverOperation } from '../../approver-grants/approver-families';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import type { RequestAuthorizationSnapshot } from '../../auth/request-authorization-snapshot.helper';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { buildLearnerMembershipWorld } from './learner-membership-world';

/**
 * J165 (feature-22 FR-012 publication): the feature-22 world plus the facts the
 * school-named approver check reads (leaf schools, people, memberships and the
 * database clock). The shared fake is augmented here, not changed.
 */
export const NAMED_POLICY_OPERATION = approverOperation('progression.policy');

/** What the policy specs cite, stored in the acting school as a person would add it. */
const CITED_REFERENCES = {
  rule: [
    'school/progression/rules-v1',
    'school/progression/rules-v2',
    'school/other-rule',
    'school/second-rule',
    'other-rule',
  ],
  evidence: [
    'final_results',
    'school/decision-reason-1',
    'school/recorded-evidence-1',
    'school/evidence-source-1',
    'school/new',
    'school/other-source',
    'school/other-evidence',
    'r'.repeat(200),
    'e'.repeat(200),
    'p'.repeat(200),
  ],
  notice: ['school/notice-v1', 'notice'],
  appeal: ['school/appeal-v1', 'appeal'],
};

export interface PolicyPerson {
  id: string;
  tenantId: string;
  /** The server-resolved leaf school of this person's requests. */
  schoolId: string | null;
  impersonatedBy?: string;
  session?: string;
  proofUntil?: number | null;
}

interface Membership {
  role?: string;
  id: string;
  tenant_id: string;
  organization_id: string;
  user_id: string;
}

interface MembershipWhere {
  tenant_id: string;
  organization_id: string;
  user_id: string | { in: string[] };
}

/** `grantOnly`: every person is a school member by a live staff role grant in
 * access_grants and holds no user_roles row at all (feature-30 FR-072).
 */
export function buildProgressionPolicyWorld(
  options: { grantOnly?: boolean } = {},
) {
  const world = buildLearnerMembershipWorld();
  const { prisma, ids } = world;
  const otherTenant = randomUUID();
  const otherTenantSchool = randomUUID();
  const memberships: Membership[] = [];
  Object.assign(prisma, {
    user_roles: {
      findFirst: ({ where }: { where: MembershipWhere }) =>
        Promise.resolve(
          memberships.find(
            (row) =>
              row.tenant_id === where.tenant_id &&
              row.organization_id === where.organization_id &&
              (typeof where.user_id === 'string'
                ? row.user_id === where.user_id
                : where.user_id.in.includes(row.user_id)),
          ) ?? null,
        ),
    },
    // A tagged template naming access_duty_ is a published duty-rule read:
    // none is published here.
    $queryRaw: (query?: unknown) =>
      Promise.resolve(
        Array.isArray(query) && query.join('').includes('access_duty_')
          ? []
          : [{ epoch_ms: Date.now(), isolation: 'read committed' }],
      ),
    // Nest probes every provider for lifecycle hooks; the fake has none.
    onModuleInit: undefined,
    onModuleDestroy: undefined,
    onApplicationBootstrap: undefined,
    beforeApplicationShutdown: undefined,
    onApplicationShutdown: undefined,
  });

  for (const [id, tenantId] of [
    [ids.school, ids.tenant],
    [ids.sibling, ids.tenant],
    [otherTenantSchool, otherTenant],
  ]) {
    prisma.seed('organizations', {
      id,
      tenant_id: tenantId,
      type: 'school',
      is_active: true,
      archived_at: null,
      parent_organization_id: null,
      schools: { tenant_id: tenantId, is_active: true },
    });
  }

  /** Stores what the specs cite in one more school, `mark` keeping codes apart. */
  const citeIn = (tenantId: string, schoolId: string, mark = '') =>
    Object.entries(CITED_REFERENCES)
      .flatMap(([kind, codes]) => codes.map((code) => ({ kind, code })))
      .forEach(({ kind, code }, index) =>
        prisma.seed('progression_policy_references', {
          tenant_id: tenantId,
          organization_id: schoolId,
          reference_no: index + 1,
          kind,
          code: `${mark}${code}`,
          title: code,
          body: code,
          intent_id: randomUUID(),
        }),
      );
  citeIn(ids.tenant, ids.school);

  const person = (
    tenantId: string = ids.tenant,
    schoolId: string = ids.school,
    id: string = randomUUID(),
    labelOnly = false,
  ): PolicyPerson => {
    prisma.seed('profiles', {
      id,
      tenant_id: tenantId,
      organization_id: schoolId,
      status: 'active',
      archived_at: null,
    });
    if (options.grantOnly && !labelOnly)
      grantRow({ id, tenantId, schoolId }, schoolId, { role: 'teacher' });
    else
      memberships.push({
        role: 'school_administrator',
        id: randomUUID(),
        tenant_id: tenantId,
        organization_id: schoolId,
        user_id: id,
      });
    return { id, tenantId, schoolId };
  };

  const grantRow = (
    who: PolicyPerson,
    organizationId: string,
    patch: Record<string, unknown>,
  ) =>
    prisma.seed('access_grants', {
      tenant_id: who.tenantId,
      organization_id: organizationId,
      principal_id: who.id,
      scope_kind: 'SCHOOL',
      role: null,
      operations: [],
      purposes: [],
      forbidden_purposes: [],
      delegable: false,
      mfa_condition: 'NONE',
      status: 'ACTIVE',
      version: 1,
      parent_grant_id: null,
      granted_by: 'school-namer',
      effective_from: new Date('2020-01-01'),
      effective_to: null,
      intent_id: randomUUID(),
      ...patch,
    });

  /** The school names `who` as an approver for progression.policy. */
  const name = (who: PolicyPerson, organizationId = who.schoolId) => {
    if (!organizationId) throw new Error('a school is required');
    return grantRow(who, organizationId, {
      operations: [NAMED_POLICY_OPERATION],
    });
  };

  /** The school-issued progression.policy.approve grant that gates drafting. */
  const grantDrafting = (who: PolicyPerson) => {
    if (!who.schoolId) throw new Error('a school is required');
    const scope = {
      tenant_id: who.tenantId,
      organization_id: who.schoolId,
    };
    const namer = randomUUID();
    const parent = grantRow(person(who.tenantId, who.schoolId), who.schoolId, {
      operations: ['progression.policy.approver.issue'],
      principal_id: namer,
    });
    const intentId = randomUUID();
    const grant = grantRow(who, who.schoolId, {
      operations: ['progression.policy.approve'],
      parent_grant_id: parent.id,
      granted_by: namer,
      intent_id: intentId,
    });
    prisma.seed('access_grant_events', {
      ...scope,
      grant_id: grant.id,
      actor_id: namer,
      kind: 'ISSUED',
      intent_id: intentId,
    });
    return grant;
  };

  return {
    world,
    otherTenant,
    otherTenantSchool,
    citeIn,
    person,
    labelOnly: () => person(ids.tenant, ids.school, randomUUID(), true),
    name,
    grantDrafting,
    grantRow,
  };
}

export function policySnapshotFor(
  who: PolicyPerson,
): RequestAuthorizationSnapshot {
  return {
    kind: 'request',
    subjectId: who.id,
    tenantId: who.tenantId,
    leafSchoolId: who.schoolId,
    userActive: true,
    tenantActive: true,
    subscriptionActive: true,
    assurance: 'aal1',
    revoked: false,
    capabilities: new Set<string>(),
    takenAt: new Date().toISOString(),
    sessionId: who.session ?? 'session-1',
    profile: {
      found: true,
      status: 'active',
      tenantId: who.tenantId,
      organizationId: who.schoolId,
      mustChangePassword: false,
      updatedAtMs: 0,
    },
    principalTenantId: who.tenantId,
    tenantState: {
      found: true,
      status: 'active',
      isActive: true,
      inactive: false,
    },
    roleRows: [],
    mfa: {
      requireMfa: false,
      sessionProven: (who.proofUntil ?? 0) > Date.now(),
      hasVerifiedFactor: false,
      factor: null,
    },
    sessionRevoked: false,
  };
}

/** Stands in for SupabaseGuard: the header picks which verified session calls. */
export function sessionGuard(
  people: ReadonlyMap<string, PolicyPerson>,
  defaultProofUntil = 0,
): CanActivate {
  return {
    canActivate(context: ExecutionContext): boolean {
      const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
      const header = request.headers?.['x-test-person'];
      const who = typeof header === 'string' ? people.get(header) : undefined;
      if (!who) return false;
      request.user = {
        sub: who.id,
        tenant_id: who.tenantId,
        ...(who.impersonatedBy ? { actorSub: who.impersonatedBy } : {}),
      };
      const proofUntil =
        who.proofUntil === undefined ? defaultProofUntil : who.proofUntil;
      attachSnapshot(request, policySnapshotFor({ ...who, proofUntil }));
      return true;
    },
  };
}
