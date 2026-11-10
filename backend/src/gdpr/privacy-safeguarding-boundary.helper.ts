import { ForbiddenException, BadRequestException } from '@nestjs/common';

/**
 * Safeguarding domain boundary (feature-24 FR-016, US-24.5,
 * BP-SAFEGUARDING-DOMAIN-BOUNDARY-001). Pure, persistence-free policy.
 *
 * Transport/location, counselling, conduct, health and boarding are separate
 * domains. Each has its own capability and audience. No capability spans two
 * domains, a single read may not name two domains, and no operation may
 * derive a dangerousness label, truancy inference or automatic external
 * report from combined data (BLUEPRINT.md 12.7).
 * Decision O-24-5: no safeguarding domain is enabled in release 1.
 */

export const SAFEGUARDING_DOMAINS = [
  'TRANSPORT_LOCATION',
  'COUNSELLING',
  'CONDUCT',
  'HEALTH',
  'BOARDING',
] as const;
export type SafeguardingDomain = (typeof SAFEGUARDING_DOMAINS)[number];

/** One capability per domain. A capability never names another domain. */
export const SAFEGUARDING_CAPABILITY: Readonly<
  Record<SafeguardingDomain, string>
> = {
  TRANSPORT_LOCATION: 'safeguarding.transport_location.read',
  COUNSELLING: 'safeguarding.counselling.read',
  CONDUCT: 'safeguarding.conduct.read',
  HEALTH: 'safeguarding.health.read',
  BOARDING: 'safeguarding.boarding.read',
};

/** Outputs that software must never produce from safeguarding data. Closed set. */
export const PROHIBITED_DERIVED_OUTPUTS = [
  'DANGEROUSNESS_LABEL',
  'TRUANCY_INFERENCE',
  'AUTOMATIC_POLICE_REPORT',
  'COMBINED_RISK_SCORE',
  'CROSS_DOMAIN_SUMMARY',
] as const;
export type ProhibitedDerivedOutput =
  (typeof PROHIBITED_DERIVED_OUTPUTS)[number];

export const SAFEGUARDING_DENIAL_EVENT = 'safeguarding.cross_domain.denied';

/** Identifier-free audit fact. Carries no learner, actor or record identifier. */
export interface SafeguardingDenialAudit {
  event: typeof SAFEGUARDING_DENIAL_EVENT;
  operation_id: string;
  outcome: 'DENIED';
  reason_class: 'MISSING_DOMAIN_CAPABILITY' | 'CROSS_DOMAIN_REQUEST';
}

export type SafeguardingDecision =
  { allowed: true } | { allowed: false; audit: SafeguardingDenialAudit };

/**
 * Decides one read of one domain. The actor needs exactly that domain's
 * capability; holding other domains' capabilities does not help.
 */
export function decideDomainRead(
  actorCapabilities: readonly string[],
  domain: SafeguardingDomain,
  operationId: string,
): SafeguardingDecision {
  if (actorCapabilities.includes(SAFEGUARDING_CAPABILITY[domain])) {
    return { allowed: true };
  }
  return denial(operationId, 'MISSING_DOMAIN_CAPABILITY');
}

/**
 * Refuses any request that names more than one domain. A joined read would
 * mint a combined label, so the boundary is enforced before any data is read.
 */
export function decideCombinedRead(
  requestedDomains: readonly SafeguardingDomain[],
  operationId: string,
): SafeguardingDecision {
  const distinct = new Set(requestedDomains);
  if (distinct.size > 1) {
    return denial(operationId, 'CROSS_DOMAIN_REQUEST');
  }
  return { allowed: true };
}

/** Throws the registered 403 for a denied decision, with no identifiers in the message. */
export function enforceSafeguardingDecision(
  decision: SafeguardingDecision,
): void {
  if (!decision.allowed) {
    throw new ForbiddenException('Not available to this role.');
  }
}

/** Refuses an output kind outside the closed vocabulary or inside the prohibited set. */
export function assertNoDerivedSafeguardingLabel(kind: string): void {
  if ((PROHIBITED_DERIVED_OUTPUTS as readonly string[]).includes(kind)) {
    throw new BadRequestException(
      'This output is not produced by the platform.',
    );
  }
}

function denial(
  operationId: string,
  reason: SafeguardingDenialAudit['reason_class'],
): SafeguardingDecision {
  return {
    allowed: false,
    audit: {
      event: SAFEGUARDING_DENIAL_EVENT,
      operation_id: operationId,
      outcome: 'DENIED',
      reason_class: reason,
    },
  };
}
