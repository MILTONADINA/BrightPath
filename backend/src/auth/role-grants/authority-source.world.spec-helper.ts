import type { ExecutionContext } from '@nestjs/common';
import { PlatformPerformanceDutyGuard } from '../../platform-performance/platform-performance-duty.guard';
import {
  authoritySourceOf,
  type SourcedCapability,
} from '../../common/capabilities/authority-sources.capabilities';
import type { CohortProfileCapability } from '../../common/capabilities/cohort-profiles.capabilities';
import type { TenancyLifecycleCapability } from '../../common/capabilities/tenancy-lifecycle.capabilities';
import { ErrorCode } from '../../common/errors/error-codes';
import { operatorGrantTables } from './authority-source.operator-grant.spec-helper';
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import {
  TenancyLifecycleAuthority,
  UnverifiedTenancyLifecycleStepUp,
} from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import type {
  OperatorRoster,
  SchoolNomination,
  TenantOwnerRecord,
  TenantOwnerStepUp,
} from './authority-source.ports';
import { verifyOperatorRoster } from './authority-operator-roster.helper';
import { AuthoritySourceResolver } from './authority-source.resolver';
import {
  NOW,
  memoryRosterMark,
  nomination,
  ownerRecord,
  rosterFixture,
  stepUp,
} from './authority-source.spec-helper';
import {
  RoleGrantCohortProfilesGrants,
  RoleGrantTenancyLifecycleGrants,
} from './role-grant-module-adapters';
import { RoleGrantResolver } from './role-grant.resolver';

export { NOW };

/**
 * The owner capabilities whose routes hand the request to the check (FR-055);
 * the caller tenant of the port path comes from it (FR-054).
 */
const ROUTE_PASSES_REQUEST = new Set([
  'school.create',
  'school.archive',
  'school.rename',
  'school.move',
  'staff.school.transfer',
  'tenant.slug.claim',
  'tenant.domain.claim',
]);
const request = (tenantId: string) =>
  ({ user: { tenant_id: tenantId } }) as never;
export const HOLDER = 'p1';
export const OPERATOR_PERSON = 'op-1';

/** Fake ports and a read-only profile store around the real resolver. */
export function authorityWorld() {
  const state: {
    nominations: SchoolNomination[];
    owner: TenantOwnerRecord | null;
    stepUp: TenantOwnerStepUp | null;
    roster: OperatorRoster | null;
    profiles: { id: string; tenant_id: string | null; status: string }[];
    /** Manifest id to the person who admitted it. */
    manifests: Record<string, string>;
  } = {
    manifests: {},
    nominations: [],
    owner: null,
    stepUp: null,
    roster: null,
    // A platform operator has no tenant (FR-052).
    profiles: [
      { id: HOLDER, tenant_id: 't1', status: 'active' },
      { id: OPERATOR_PERSON, tenant_id: null, status: 'active' },
    ],
  };
  const writes: string[] = [];
  const profiles = {
    findFirst: jest.fn(
      (a: { where: { id: string; tenant_id: string | null } }) =>
        Promise.resolve(
          state.profiles.find(
            (p) => p.id === a.where.id && p.tenant_id === a.where.tenant_id,
          ) ?? null,
        ),
    ),
    update: jest.fn(() => Promise.resolve(writes.push('update'))),
    create: jest.fn(() => Promise.resolve(writes.push('create'))),
  };
  const manifests = {
    findUnique: jest.fn((a: { where: { id: string } }) => {
      const admitter = state.manifests[a.where.id];
      return Promise.resolve(
        admitter
          ? {
              admitted_by: admitter,
              manifest_digest: `digest-of-${a.where.id}`,
            }
          : null,
      );
    }),
  };
  /** FR-063: nobody drafted anything unless a test says so. */
  const drafts = {
    findFirst: jest.fn((_query: unknown): Promise<{ id: string } | null> =>
      Promise.resolve(null),
    ),
  };
  // The one role grant of this world: the operator's stored grant (FR-094),
  // answered only while their profile has no tenant and is live.
  const stored = operatorGrantTables(() =>
    state.profiles
      .filter((p) => p.id === OPERATOR_PERSON && p.tenant_id === null)
      .map((p) => p.id),
  );
  const empty = { findMany: jest.fn(() => Promise.resolve([])) };
  const prisma = {
    profiles: Object.assign(profiles, stored.profiles),
    access_grants: stored.access_grants,
    access_grant_revocations: empty,
    platform_grant_revocations: empty,
    release_manifests: manifests,
  };
  const marks = memoryRosterMark();
  /** As an earlier write path did: a read admits only a recorded roster. */
  const record = () => {
    const verified = verifyOperatorRoster(state.roster, NOW);
    if (verified) void marks.raise(verified, {} as never);
  };
  const resolver = new AuthoritySourceResolver(
    prisma as never,
    { nominationsFor: () => Promise.resolve(state.nominations) },
    { ownerOf: () => Promise.resolve(state.owner) },
    { latestStepUp: () => Promise.resolve(state.stepUp) },
    { current: () => Promise.resolve(state.roster) },
    marks,
  );
  const roles = new RoleGrantResolver(prisma as never);
  const tenancy = new TenancyLifecycleAuthority(
    new RoleGrantTenancyLifecycleGrants(roles, resolver),
    new UnverifiedTenancyLifecycleStepUp(),
  );
  const cohort = new CohortProfilesAccessService(
    new RoleGrantCohortProfilesGrants(roles, resolver),
  );

  const isCohort = (c: string) =>
    c.startsWith('profile.') ||
    c.startsWith('release.') ||
    c.startsWith('ops.');

  return {
    state,
    prisma,
    resolver,
    tenancy,
    profiles,
    manifests,
    drafts,
    request,
    writes: () => writes.length,
    grant(capability: SourcedCapability) {
      const holder = authoritySourceOf(capability)?.holder;
      if (holder === 'SCHOOL_NAMED')
        state.nominations = [nomination({ family: capability })];
      if (holder === 'TENANT_OWNER') {
        state.owner = ownerRecord();
        state.stepUp = stepUp({ capability });
      }
      if (holder === 'PLATFORM_OPERATOR') {
        state.roster = rosterFixture({ capabilities: [capability] }).current();
        record();
      }
    },
    revoke(capability: SourcedCapability) {
      const holder = authoritySourceOf(capability)?.holder;
      if (holder === 'SCHOOL_NAMED')
        state.nominations = [
          nomination({ family: capability, revokedAt: NOW }),
        ];
      if (holder === 'TENANT_OWNER')
        state.owner = ownerRecord({ endedAt: NOW });
      if (holder === 'PLATFORM_OPERATOR') {
        state.roster = rosterFixture({
          sequence: 2,
          capabilities: [capability],
          entry: { revoked: true },
        }).current();
        record();
      }
    },
    ask(capability: string, personId: string) {
      return resolver.decide({
        capability,
        personId,
        tenantId: 't1',
        schoolId: 's1',
        drafterId: 'another-person',
      });
    },
    async throughPort(
      capability: SourcedCapability,
      personId: string,
    ): Promise<void> {
      if (authoritySourceOf(capability)?.holder === 'SCHOOL_NAMED') {
        const held = await resolver.holdsResearchCapability(
          { tenantId: 't1', userId: personId },
          capability,
          's1',
        );
        // The signature the research service binds (FR-058).
        if (held) return;
        throw Object.assign(new Error('refused'), {
          code: ErrorCode.RESEARCH_AUTHORITY_MISSING,
        });
      }
      // J056: the platform duty's route asks through its own guard.
      if (capability === 'ops.platform_performance.read') {
        const context = {
          switchToHttp: () => ({
            getRequest: () => ({ user: { sub: personId } }),
          }),
        } as ExecutionContext;
        await new PlatformPerformanceDutyGuard(resolver)
          .canActivate(context)
          .catch(() => {
            throw Object.assign(new Error('refused'), {
              code: ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
            });
          });
        return;
      }
      if (!isCohort(capability))
        return tenancy.assertGranted(
          personId,
          capability as TenancyLifecycleCapability,
          ROUTE_PASSES_REQUEST.has(capability) ? request('t1') : undefined,
        );
      const asked = capability as CohortProfileCapability;
      return authoritySourceOf(capability)?.scope === 'PLATFORM'
        ? cohort.requirePlatform(personId, asked)
        : cohort.requireTenant('t1', personId, asked);
    },
    refusalCode(capability: string): ErrorCode {
      if (capability.startsWith('research.'))
        return ErrorCode.RESEARCH_AUTHORITY_MISSING;
      return isCohort(capability)
        ? ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED
        : ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED;
    },
  };
}
