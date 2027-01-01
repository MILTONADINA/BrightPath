/**
 * Feature 30 FR-088: the closed map from a capability that no first-school role
 * contains to the class of holder and the scope it may be held at. A capability
 * absent here has no authority from this source. An entry is not a grant and
 * admits nothing to a release.
 */
import type { CohortProfileCapability } from './cohort-profiles.capabilities';
import type { PlatformPaymentOperatorDuty } from './platform-payment.capabilities';
import type { ResearchCapabilityId } from './research-supervision.capabilities';
import type { TenancyLifecycleCapability } from './tenancy-lifecycle.capabilities';

export type AuthorityHolderClass =
  'SCHOOL_NAMED' | 'TENANT_OWNER' | 'PLATFORM_OPERATOR';
export type AuthorityScope = 'SCHOOL' | 'TENANT' | 'PLATFORM';

export type SourcedCapability =
  | CohortProfileCapability
  | ResearchCapabilityId
  | TenancyLifecycleCapability
  | PlatformPaymentOperatorDuty;

export interface AuthoritySourceEntry {
  holder: AuthorityHolderClass;
  scope: AuthorityScope;
  /**
   * TENANT_OWNER only (FR-045): every route asserting the capability binds its
   * target tenant to the caller's verified tenant.
   */
  routeBindsCallerTenant?: true;
  /** An approving act, refused to the drafter of the item (FR-044). */
  approves?: true;
  /** A stored record names the drafter; without it there is no admission (FR-051). */
  requiresDrafter?: true;
  /**
   * The same capability also withdraws what was approved. A withdrawal is not
   * an approval, so it needs no drafter (FR-064).
   */
  withdrawable?: true;
  /**
   * Its routes change something, so its check may record the roster order
   * (FR-056). The lifecycle write paths say so per call instead.
   */
  writes?: true;
}

const ownerOfCallerTenant: AuthoritySourceEntry = {
  holder: 'TENANT_OWNER',
  scope: 'TENANT',
  routeBindsCallerTenant: true,
};
const ownerOfNamedTenant: AuthoritySourceEntry = {
  holder: 'TENANT_OWNER',
  scope: 'TENANT',
};

export const AUTHORITY_SOURCES: Readonly<
  Partial<Record<SourcedCapability, AuthoritySourceEntry>>
> = Object.freeze({
  // One nomination family per capability: naming for one confers no other.
  'research.ethics.approve': {
    holder: 'SCHOOL_NAMED',
    scope: 'SCHOOL',
    approves: true,
    requiresDrafter: true,
    withdrawable: true,
  },
  'research.supervisor.assign': { holder: 'SCHOOL_NAMED', scope: 'SCHOOL' },
  'research.result.issue': { holder: 'SCHOOL_NAMED', scope: 'SCHOOL' },
  'research.examiner.appoint': { holder: 'SCHOOL_NAMED', scope: 'SCHOOL' },
  'research.grant.issue': { holder: 'SCHOOL_NAMED', scope: 'SCHOOL' },
  // Read in the caller's own verified tenant.
  'profile.claims.read': { holder: 'PLATFORM_OPERATOR', scope: 'TENANT' },
  'profile.claims.check': {
    holder: 'PLATFORM_OPERATOR',
    scope: 'PLATFORM',
    writes: true,
  },
  'profile.budget.record': {
    holder: 'PLATFORM_OPERATOR',
    scope: 'PLATFORM',
    writes: true,
  },
  // FR-062: storing a draft approves nothing and needs no drafter of its own.
  'profile.locale.submit': {
    holder: 'PLATFORM_OPERATOR',
    scope: 'PLATFORM',
    writes: true,
  },
  'ops.signal_inventory.draft': {
    holder: 'PLATFORM_OPERATOR',
    scope: 'PLATFORM',
    writes: true,
  },
  'release.manifest.draft': {
    holder: 'PLATFORM_OPERATOR',
    scope: 'PLATFORM',
    writes: true,
  },
  // FR-059 / FR-063: an approval passes only with the stored drafter of what
  // is approved, and never to that person.
  'profile.locale.admit': {
    holder: 'PLATFORM_OPERATOR',
    scope: 'PLATFORM',
    approves: true,
    requiresDrafter: true,
    writes: true,
  },
  'ops.signal_inventory.approve': {
    holder: 'PLATFORM_OPERATOR',
    scope: 'PLATFORM',
    approves: true,
    requiresDrafter: true,
    writes: true,
  },
  'release.manifest.admit': {
    holder: 'PLATFORM_OPERATOR',
    scope: 'PLATFORM',
    approves: true,
    requiresDrafter: true,
    writes: true,
  },
  'release.manifest.transition': {
    holder: 'PLATFORM_OPERATOR',
    scope: 'PLATFORM',
    approves: true,
    requiresDrafter: true,
    writes: true,
  },
  'release.manifest.read': { holder: 'PLATFORM_OPERATOR', scope: 'PLATFORM' },
  'release.cohort.read': { holder: 'PLATFORM_OPERATOR', scope: 'PLATFORM' },
  // The routes of these take the tenant from the verified principal.
  'school.rename': ownerOfCallerTenant,
  'school.create': ownerOfCallerTenant,
  'school.archive': ownerOfCallerTenant,
  'school.move': ownerOfCallerTenant,
  'staff.school.transfer': ownerOfCallerTenant,
  'tenant.slug.claim': ownerOfCallerTenant,
  'tenant.domain.claim': ownerOfCallerTenant,
  // These routes name the tenant in the path without binding it (FR-045).
  'tenant.cancel': ownerOfNamedTenant,
  'tenant.lifecycle.read': ownerOfNamedTenant,
  // Authority only; the effect stays refused (FR-048).
  'tenant.delete': ownerOfNamedTenant,
  // Feature 93 H-5: the drafter is held by the stored exit, and the database
  // refuses an approval by that person.
  'platform.payment.review': { holder: 'PLATFORM_OPERATOR', scope: 'PLATFORM' },
  'platform.payment.exit.draft': {
    holder: 'PLATFORM_OPERATOR',
    scope: 'PLATFORM',
    writes: true,
  },
  'platform.payment.exit.approve': {
    holder: 'PLATFORM_OPERATOR',
    scope: 'PLATFORM',
    writes: true,
  },
  'saas.suspend': { holder: 'PLATFORM_OPERATOR', scope: 'PLATFORM' },
  'saas.trial.start': { holder: 'PLATFORM_OPERATOR', scope: 'PLATFORM' },
  'saas.catalog.manage': { holder: 'PLATFORM_OPERATOR', scope: 'PLATFORM' },
  'saas.catalog.approve': {
    holder: 'PLATFORM_OPERATOR',
    scope: 'PLATFORM',
    approves: true,
  },
  'saas.cancellation_terms.draft': {
    holder: 'PLATFORM_OPERATOR',
    scope: 'PLATFORM',
    writes: true,
  },
  'saas.cancellation_terms.publish': {
    holder: 'PLATFORM_OPERATOR',
    scope: 'PLATFORM',
    approves: true,
    writes: true,
  },
});

export function authoritySourceOf(
  capability: string,
): AuthoritySourceEntry | null {
  return Object.prototype.hasOwnProperty.call(AUTHORITY_SOURCES, capability)
    ? (AUTHORITY_SOURCES[capability as SourcedCapability] ?? null)
    : null;
}
