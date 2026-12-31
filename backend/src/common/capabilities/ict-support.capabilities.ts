/**
 * Feature 20 (BPA-ICT-SUPPORT) operation / capability vocabulary.
 *
 * FR-009 / FR-014 / US-20.1 (BP-ICT-SUPPORT-AUTHORITY-001): the ICT support
 * capability set is its own closed set of operation capabilities. It never
 * implies, includes or converts to secret inspection, impersonation, identity
 * recovery, provider activation, production access or release authority.
 *
 * FR-008: this file is the single backend definition of the vocabulary. DTOs,
 * Swagger decorators and the generated TypeScript/Dart projections consume it
 * unchanged. Groups g2 (devices) and g3 (services / integration changes)
 * import these constants; they must not redefine them.
 *
 * Grants are deny-by-default. OWNER-GRANT-001 (the grant model owned by
 * Feature 21) is undecided, so no grant source exists yet and the only grant
 * source shipped here returns no rows. No role label (including the legacy
 * `TECHNICIAN` label), role rank or wildcard grants anything.
 */

/** Ticket, inventory and service capabilities: the ICT support set. */
export const ICT_CAPABILITY = {
  TICKET_READ: 'ict.ticket.read',
  TICKET_CREATE: 'ict.ticket.create',
  TICKET_ASSIGN: 'ict.ticket.assign',
  TICKET_CLOSE: 'ict.ticket.close',
  INVENTORY_READ: 'ict.inventory.read',
  INVENTORY_WRITE: 'ict.inventory.write',
  SERVICE_READ: 'ict.service.read',
  SERVICE_WRITE: 'ict.service.write',
  INTEGRATION_PROPOSE: 'ict.integration.propose',
  INTEGRATION_REVIEW: 'ict.integration.review',
  INTEGRATION_APPLY: 'ict.integration.apply',
} as const;

export type IctCapability =
  (typeof ICT_CAPABILITY)[keyof typeof ICT_CAPABILITY];

/** The ordinary helpdesk set (FR-009 list). */
export const ICT_SUPPORT_CAPABILITIES: readonly IctCapability[] = Object.freeze(
  [
    ICT_CAPABILITY.TICKET_READ,
    ICT_CAPABILITY.TICKET_CREATE,
    ICT_CAPABILITY.TICKET_ASSIGN,
    ICT_CAPABILITY.TICKET_CLOSE,
    ICT_CAPABILITY.INVENTORY_READ,
    ICT_CAPABILITY.INVENTORY_WRITE,
    ICT_CAPABILITY.SERVICE_READ,
    ICT_CAPABILITY.SERVICE_WRITE,
  ],
);

/**
 * Integration administration: a separate capability triple with reviewer
 * separation (Data Ownership & Isolation, "Capability separation"). It is not
 * part of the helpdesk set and is never implied by it.
 */
export const ICT_INTEGRATION_CAPABILITIES: readonly IctCapability[] =
  Object.freeze([
    ICT_CAPABILITY.INTEGRATION_PROPOSE,
    ICT_CAPABILITY.INTEGRATION_REVIEW,
    ICT_CAPABILITY.INTEGRATION_APPLY,
  ]);

export const ALL_ICT_CAPABILITIES: readonly IctCapability[] = Object.freeze([
  ...ICT_SUPPORT_CAPABILITIES,
  ...ICT_INTEGRATION_CAPABILITIES,
]);

/**
 * Authorities that are EXCLUDED from every ICT capability (FR-009, FR-014,
 * "Refusals that are themselves requirements"). They are independently granted
 * and reviewed elsewhere; nothing in this feature can reach them.
 */
export const ICT_EXCLUDED_AUTHORITY = {
  SECRET_INSPECTION: 'secret.inspect',
  IMPERSONATION: 'identity.impersonate',
  IDENTITY_RECOVERY: 'identity.recover',
  PROVIDER_ACTIVATION: 'provider.activate',
  PRODUCTION_ACCESS: 'production.access',
  RELEASE_AUTHORITY: 'release.authority',
} as const;

export type IctExcludedAuthority =
  (typeof ICT_EXCLUDED_AUTHORITY)[keyof typeof ICT_EXCLUDED_AUTHORITY];

export const ICT_EXCLUDED_AUTHORITIES: readonly IctExcludedAuthority[] =
  Object.freeze(Object.values(ICT_EXCLUDED_AUTHORITY));

/**
 * Implication closure. Every ICT capability implies exactly itself: assign
 * does not imply close, write does not imply read, and nothing implies an
 * excluded authority. Kept explicit so a future edit is a reviewed diff.
 */
export const ICT_CAPABILITY_IMPLIES: Readonly<
  Record<IctCapability, readonly string[]>
> = Object.freeze(
  Object.fromEntries(ALL_ICT_CAPABILITIES.map((c) => [c, Object.freeze([c])])),
) as Readonly<Record<IctCapability, readonly string[]>>;

/**
 * Catalogue operation ids (working labels until LB-09 assigns the final
 * catalogue_operation_id, CAPABILITY-NAMES decision). Each operation names the
 * single capability it needs and the release-profile requirement row it
 * belongs to. Idempotency contract per FR-003.
 */
export type IctIdempotencyContract = 'NONE' | 'ZERO_OR_ONE';

export interface IctOperation {
  readonly operationId: string;
  readonly capability: IctCapability | null;
  readonly requirementRow: string;
  readonly idempotency: IctIdempotencyContract;
}

export const ICT_REQUIREMENT_ROW = {
  AUTHORITY: 'BP-ICT-SUPPORT-AUTHORITY-001',
  TICKET: 'BP-ICT-SUPPORT-TICKET-001',
  DEVICE: 'BP-ICT-DEVICE-INVENTORY-001',
  SERVICE: 'BP-ICT-SERVICE-INVENTORY-001',
  INTEGRATION: 'BP-ICT-INTEGRATION-ADMIN-001',
} as const;

const op = (
  operationId: string,
  capability: IctCapability | null,
  requirementRow: string,
  idempotency: IctIdempotencyContract,
): IctOperation =>
  Object.freeze({ operationId, capability, requirementRow, idempotency });

const R = ICT_REQUIREMENT_ROW;
const C = ICT_CAPABILITY;

export const ICT_OPERATION = Object.freeze({
  // Tickets (g1). Ticket list/detail: requester-own OR leaf in ict.ticket.read.
  TICKET_LIST: op('ict.ticket.list', C.TICKET_READ, R.TICKET, 'NONE'),
  TICKET_GET: op('ict.ticket.get', C.TICKET_READ, R.TICKET, 'NONE'),
  // Create: "any enabled staff principal" (API Requirements); capability null
  // means the predicate is the server-resolved actor leaf, not an ICT grant.
  TICKET_CREATE: op('ict.ticket.create', null, R.TICKET, 'ZERO_OR_ONE'),
  TICKET_ASSIGN: op(
    'ict.ticket.assign',
    C.TICKET_ASSIGN,
    R.TICKET,
    'ZERO_OR_ONE',
  ),
  TICKET_STATUS: op(
    'ict.ticket.status',
    C.TICKET_CLOSE,
    R.TICKET,
    'ZERO_OR_ONE',
  ),
  STATS: op('ict.stats.read', C.TICKET_READ, R.AUTHORITY, 'NONE'),
  // The caller's own capability list (presentation hint; no resource data).
  CAPABILITIES_READ: op('ict.capabilities.read', null, R.AUTHORITY, 'NONE'),
  // Devices (g2).
  DEVICE_LIST: op('ict.device.list', C.INVENTORY_READ, R.DEVICE, 'NONE'),
  DEVICE_CUSTODY_LIST: op(
    'ict.device.custody.list',
    C.INVENTORY_READ,
    R.DEVICE,
    'NONE',
  ),
  DEVICE_REGISTER: op(
    'ict.device.register',
    C.INVENTORY_WRITE,
    R.DEVICE,
    'ZERO_OR_ONE',
  ),
  DEVICE_CORRECT: op(
    'ict.device.correct',
    C.INVENTORY_WRITE,
    R.DEVICE,
    'ZERO_OR_ONE',
  ),
  // Services and integration changes (g3).
  SERVICE_LIST: op('ict.service.list', C.SERVICE_READ, R.SERVICE, 'NONE'),
  SERVICE_REGISTER: op(
    'ict.service.register',
    C.SERVICE_WRITE,
    R.SERVICE,
    'ZERO_OR_ONE',
  ),
  SERVICE_UPDATE: op(
    'ict.service.update',
    C.SERVICE_WRITE,
    R.SERVICE,
    'ZERO_OR_ONE',
  ),
  INTEGRATION_LIST: op(
    'ict.integration.list',
    C.INTEGRATION_REVIEW,
    R.INTEGRATION,
    'NONE',
  ),
  INTEGRATION_PROPOSE: op(
    'ict.integration.propose',
    C.INTEGRATION_PROPOSE,
    R.INTEGRATION,
    'ZERO_OR_ONE',
  ),
  INTEGRATION_REVIEW: op(
    'ict.integration.review',
    C.INTEGRATION_REVIEW,
    R.INTEGRATION,
    'ZERO_OR_ONE',
  ),
  INTEGRATION_APPLY: op(
    'ict.integration.apply',
    C.INTEGRATION_APPLY,
    R.INTEGRATION,
    'ZERO_OR_ONE',
  ),
});

/**
 * FR-005: requirement rows admitted by FIRST_SCHOOL_PORTAL_V1. No ICT row is in
 * list A, B or C (Release Status), so this list is empty. Adding a row here is
 * a release decision (PROFILE-R1 + ADR-007 envelope), never a code default.
 */
export const ICT_ROWS_ADMITTED_BY_FIRST_SCHOOL_PORTAL_V1: readonly string[] =
  Object.freeze([]);

/**
 * OWNER-GRANT-001 status. While undecided no grant source exists and every
 * ICT capability resolves to "no leaf". Flipping this is an owner decision
 * recorded with a grant-source implementation, not an edit of this constant.
 */
export const OWNER_GRANT_001_DECIDED = false as const;

/** One canonical grant row as Feature 21 is expected to deliver it. */
export interface IctGrantRow {
  /** Exact capability string. Wildcards and role labels never match. */
  readonly capability: string;
  /** Leaf school id. `null` is NEVER a wildcard. */
  readonly organization_id: string | null;
  /** Explicit tenant-wide grant flag; must be literally `true`. */
  readonly tenant_wide?: boolean;
}

/** Resolved leaf scope for one capability. */
export interface IctCapabilityScope {
  readonly capability: IctCapability;
  readonly tenantWide: boolean;
  readonly organizationIds: readonly string[];
}

export function isIctCapability(value: unknown): value is IctCapability {
  return (
    typeof value === 'string' &&
    (ALL_ICT_CAPABILITIES as readonly string[]).includes(value)
  );
}

export function isExcludedAuthority(value: unknown): boolean {
  return (
    typeof value === 'string' &&
    (ICT_EXCLUDED_AUTHORITIES as readonly string[]).includes(value)
  );
}

/**
 * Pure resolver. Deny-by-default: only grant rows whose capability string is
 * EXACTLY the requested ICT capability count. A wildcard (`*`, `ict.*`), a
 * role label (`TECHNICIAN`, `ADMIN`), a rank, or a row naming an excluded
 * authority grants nothing. Tenant-wide requires an explicit
 * `tenant_wide === true` row with `organization_id === null`; a bare NULL
 * organization is ignored, never read as a wildcard.
 */
export function resolveIctCapabilityScope(
  grants: readonly IctGrantRow[],
  capability: IctCapability,
): IctCapabilityScope {
  if (!isIctCapability(capability)) {
    return { capability, tenantWide: false, organizationIds: [] };
  }
  const organizationIds = new Set<string>();
  let tenantWide = false;
  for (const grant of grants) {
    if (!grant || grant.capability !== capability) continue;
    if (grant.organization_id === null) {
      if (grant.tenant_wide === true) tenantWide = true;
      continue;
    }
    if (typeof grant.organization_id === 'string' && grant.organization_id) {
      organizationIds.add(grant.organization_id);
    }
  }
  return {
    capability,
    tenantWide,
    organizationIds: [...organizationIds].sort(),
  };
}

export function scopeCoversLeaf(
  scope: IctCapabilityScope,
  organizationId: string | null | undefined,
): boolean {
  if (!organizationId) return false;
  return scope.tenantWide || scope.organizationIds.includes(organizationId);
}

export function scopeIsEmpty(scope: IctCapabilityScope): boolean {
  return !scope.tenantWide && scope.organizationIds.length === 0;
}

/**
 * Asserts the closure invariant: no ICT capability implies an excluded
 * authority, an integration capability, or any capability other than itself.
 * Runs at module load so a bad edit fails the process start, not a request.
 */
export function assertIctCapabilityClosure(
  implies: Readonly<Record<string, readonly string[]>> = ICT_CAPABILITY_IMPLIES,
): void {
  for (const [capability, implied] of Object.entries(implies)) {
    for (const target of implied) {
      if (isExcludedAuthority(target)) {
        throw new Error(
          `ICT capability ${capability} must not imply excluded authority ${target}`,
        );
      }
      if (target !== capability) {
        throw new Error(
          `ICT capability ${capability} must imply only itself (found ${target})`,
        );
      }
    }
  }
  for (const excluded of ICT_EXCLUDED_AUTHORITIES) {
    // Widened first: the guard narrows a disjoint literal type to never.
    const authority: string = excluded;
    if (isIctCapability(authority)) {
      throw new Error(
        `Excluded authority ${authority} is in the ICT vocabulary`,
      );
    }
  }
}

assertIctCapabilityClosure();

/**
 * Grant source contract (Feature 21 delivers the implementation). The only
 * implementation available while OWNER-GRANT-001 is undecided returns no rows.
 */
export interface IctGrantSource {
  listGrants(
    tenantId: string,
    actorId: string,
    /** Proved by this request's session, never by a client value. */
    secondFactorVerified?: boolean,
  ): Promise<readonly IctGrantRow[]>;
}

export const DENY_ALL_ICT_GRANT_SOURCE: IctGrantSource = Object.freeze({
  listGrants: () =>
    Promise.resolve(Object.freeze([]) as readonly IctGrantRow[]),
});

/** Nest provider token so the grant source can be swapped by Feature 21. */
export const ICT_GRANT_SOURCE = Symbol('ICT_GRANT_SOURCE');
