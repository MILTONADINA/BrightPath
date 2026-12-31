/**
 * ADR-007 §§6-7 (RELEASE-AUTH-AC-006) stage two: the installed
 * execution-boundary registry. Its definitions come from the typed release
 * catalogue and the handlers actually compiled into this process, never from a
 * request field, header or payload. A handler that is not declared here, an
 * operation class this build cannot model, and a request whose authenticated
 * scope/channel cannot be resolved all keep refusing.
 */
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { nativeExecutionPermitted } from './native-execution-policy.helper';
import {
  firstSchoolPlatformDefinition,
  firstSchoolPlatformEntry,
} from './first-school-platform-execution.helper';
import { resolveBffSessionExecution } from './release-authority-bff-session-execution.helper';
import { INSTALLED_PRE_PRINCIPAL_CATALOGUE_IDS } from '../common/release-pre-principal-ids';
import {
  snapshotVerdict,
  type RequestAuthorizationSnapshot,
} from '../auth/authorization-snapshot.helper';
import { readSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { deriveCredentialChannel } from '../auth/web-credentials/credential-channel';
import {
  type ActorOrganizationScope,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import {
  handlerBindings,
  type DiscoveredController,
} from '../release-catalogue/release-catalogue-binding.helper';
import type {
  ExecutionBoundaryDefinition,
  ExecutionBoundaryRegistry,
  ExecutionIdentity,
} from './release-authority-execution-boundary.helper';
import type { ReleaseAuthorityBootSource } from './release-authority-gate.helper';
import {
  controlPlaneDefinition,
  isControlPlaneExecution,
} from './control-plane-execution.helper';
import {
  platformOperatorDefinition,
  platformOperatorEntry,
  type PlatformOperatorIdentity,
} from './platform-operator-execution.helper';
import {
  deploymentTargetKey,
  type TaggedProfileScope,
} from './release-authority.types';

/**
 * Business HTTP, cookie-only authentication BFF, the original three
 * pre-principal ids, dormant A5 setup and the exact OWNER-INVITE-002
 * publication operation plus the six exact v2
 * control-plane bindings are modelled here. None is enabled by a definition.
 * Every other public, pre-principal, callback, byte,
 * job and control-plane operation still needs its own installed adapter.
 */
const HTTP_OPERATION_CLASSES: ReadonlySet<CatalogueEntry['operation_class']> =
  new Set(['BUSINESS_HTTP', 'AUTHENTICATION_BFF']);

/** Catalogue scope kinds this boundary can represent without widening. */
function scopeKindOf(entry: CatalogueEntry): TaggedProfileScope['kind'] | null {
  // A school user's elevation remains profile-gated, not a TCB bypass.
  if (schoolElevationEntry(entry)) return 'SCHOOL';
  switch (entry.scope_kind) {
    case 'TENANT':
      return 'TENANT';
    case 'TENANT_SCHOOL':
    case 'TENANT_SCHOOL_RESOURCE':
      return 'SCHOOL';
    default:
      return null;
  }
}

function schoolElevationEntry(entry: CatalogueEntry): boolean {
  return (
    entry.catalogue_operation_id === 'auth.bff.web_session_elevate' &&
    entry.binding === 'POST /api/v1/auth/web-session/elevate' &&
    entry.operation_class === 'RELEASE_CONTROL' &&
    entry.scope_kind === 'CONTROL_PLANE' &&
    entry.authentication_class === 'CONTROL_PLANE' &&
    entry.control_plane?.kind === 'PREREQUISITE'
  );
}

/**
 * Installed labels, never request-selected. Installing the native adapter is
 * not activation: exact scope, operation and signed credential channels still
 * decide admission. ADR-012 A2 / INV-SEC-077 remain owner-controlled.
 */
const INSTALLED_SURFACE_CHANNELS: Readonly<
  Record<'BFF_SESSION' | 'BEARER', ExecutionIdentity['surface_channel'] | null>
> = Object.freeze({
  BFF_SESSION: Object.freeze({ surface: 'PORTAL', channel: 'web-production' }),
  BEARER: Object.freeze({ surface: 'NATIVE', channel: 'mobile-production' }),
});

/**
 * The measured leaf keeps TRUST-R4's three boot ids separate from dormant
 * Amendment 5 setup. Installing the latter requires a newly signed artifact
 * and non-boot manifest; it does not widen Amendment 4's boot baseline.
 * Scope kinds, operation classes, prefixes and decorators add no member.
 */
export const PRE_PRINCIPAL_OPERATION_IDS: ReadonlySet<string> = new Set(
  INSTALLED_PRE_PRINCIPAL_CATALOGUE_IDS,
);

/**
 * "The baseline's existing `surface_channel` field is fixed to `{ surface:
 * PORTAL, channel: web-production }`, and a request to any of the three is
 * compared against that fixed value, set by its operation id and never read
 * from the request."
 */
export const PRE_PRINCIPAL_SURFACE_CHANNEL: ExecutionIdentity['surface_channel'] =
  Object.freeze({ surface: 'PORTAL', channel: 'web-production' });

/**
 * A named pre-principal id: served only by an enabled `PUBLICATION` manifest
 * for this deployment-target key (section 6), under the fixed label.
 * The resolver reads nothing from the request, so no tenant, school, header,
 * claim or payload value can select a scope or a label for it.
 */
function prePrincipalDefinition(
  operationId: string,
  dependencies: readonly string[],
  publicationKey: string,
): ExecutionBoundaryDefinition {
  const identity: ExecutionIdentity = {
    scope: { kind: 'PUBLICATION', publication_id: publicationKey },
    surface_channel: PRE_PRINCIPAL_SURFACE_CHANNEL,
    authentication: 'PUBLIC',
    checks: 'PERMITTED',
  };
  return {
    operation_id: operationId,
    kind: 'HTTP',
    scope_kind: 'PUBLICATION',
    authentication: 'PUBLIC',
    dependencies,
    resolve: () =>
      Promise.resolve({
        ...identity,
        scope: { ...identity.scope },
        surface_channel: { ...PRE_PRINCIPAL_SURFACE_CHANNEL },
      }),
  };
}

/** OWNER-INVITE-002: exact manifest-gated platform operation, never a boot bypass. */
function platformInvitationEntry(entry: CatalogueEntry): boolean {
  return (
    entry.catalogue_operation_id ===
      'identity.platform_administrator.invitation_issue' &&
    entry.binding ===
      'POST /api/v1/platform/tenants/:tenantId/administrator-invitations' &&
    entry.operation_class === 'BUSINESS_HTTP' &&
    entry.scope_kind === 'PUBLICATION' &&
    entry.authentication_class === 'CONTROL_PLANE'
  );
}

/** INV-AUTHZ-175: exact operator activation bindings, not a scope/class wildcard. */
function platformActivationEntry(entry: CatalogueEntry): boolean {
  return (
    ((entry.catalogue_operation_id ===
      'platform.tenant.subscription_activate' &&
      entry.binding ===
        'POST /api/v1/platform/tenants/:tenantId/subscriptions') ||
      (entry.catalogue_operation_id ===
        'platform.tenant.activation_offers_read' &&
        entry.binding ===
          'GET /api/v1/platform/tenants/:tenantId/activation-offers')) &&
    entry.operation_class === 'BUSINESS_HTTP' &&
    entry.scope_kind === 'PUBLICATION' &&
    entry.authentication_class === 'CONTROL_PLANE'
  );
}

function platformInvitationDefinition(
  operationId: string,
  dependencies: readonly string[],
  publicationKey: string,
): ExecutionBoundaryDefinition {
  return {
    operation_id: operationId,
    kind: 'HTTP',
    scope_kind: 'PUBLICATION',
    authentication: 'USER',
    dependencies,
    resolve: (input: object) => {
      const principal = readSnapshot(input);
      if (
        !('user' in input) ||
        !input.user ||
        !principal?.userActive ||
        principal.revoked ||
        deriveCredentialChannel(input) !== 'BFF_SESSION'
      )
        return Promise.resolve(null);
      // The handler independently rechecks live operator authority, AAL2,
      // reauthentication, validated target lifecycle and exactly one leaf.
      return Promise.resolve({
        scope: { kind: 'PUBLICATION', publication_id: publicationKey },
        surface_channel: { ...PRE_PRINCIPAL_SURFACE_CHANNEL },
        authentication: 'USER',
        checks: 'PERMITTED',
      });
    },
  };
}

interface AttestedRequest {
  user?: unknown;
  /** RolesGuard's target snapshot, when that guard ran: a check, never a scope source. */
  authorizationSnapshot?: RequestAuthorizationSnapshot;
  /** The route guard's resolved school scope, when one ran: must cover the leaf. */
  organizationScope?: ActorOrganizationScope;
}

/** The operation id every gate decision uses for one compiled HTTP binding. */
export function executionOperationId(binding: string): string {
  return `backend:${binding}`;
}

/**
 * Resolve the identity of one already-authenticated HTTP request from the
 * request's single live authorization snapshot (attached after the route's
 * roles guard admitted it). Tenant claims, headers and payload never supply a
 * scope; the snapshot's own tenant and live grants do. A request naming no
 * unambiguous authorized school leaf, or carrying no installed channel, is
 * unresolved and therefore refuses.
 */
function resolveAttestedHttpIdentity(
  scopeKind: TaggedProfileScope['kind'],
  input: object,
  operationId: string,
  controller: unknown,
  handler: CallableFunction,
): ExecutionIdentity | null {
  const request = input as AttestedRequest;
  if (!request.user) return null;
  // ADR-006/ADR-007 §6, INV-AUTHZ-043: scope comes only from the
  // authentication-boundary snapshot the global MfaPolicyGuard attached for
  // this principal. Params, query, body and headers never select it.
  const principal = readSnapshot(request);
  if (!principal || !principal.userActive || !principal.tenantActive) {
    return null;
  }
  if (principal.revoked) return null;
  const tenantId = principal.tenantId;
  if (!tenantId) return null;
  const roles = request.authorizationSnapshot;
  if (roles && roles.authority.tenantId !== tenantId) return null;
  const channel = deriveCredentialChannel(request);
  if (
    channel === 'BEARER' &&
    !nativeExecutionPermitted(operationId, principal, controller, handler)
  )
    return null;
  const surfaceChannel = channel ? INSTALLED_SURFACE_CHANNELS[channel] : null;
  if (!surfaceChannel) return null;
  const identity = {
    surface_channel: { ...surfaceChannel },
    authentication: 'USER',
    checks: 'PERMITTED',
  } as const;
  if (scopeKind === 'TENANT') {
    return { ...identity, scope: { kind: 'TENANT', tenant_id: tenantId } };
  }
  const leaf = principal.leafSchoolId;
  if (!leaf) return null;
  if (roles) {
    // A named school may only confirm the leaf, never choose another one.
    if (roles.target.namedOrganizationIds.some((id) => id !== leaf)) {
      return null;
    }
    if (!snapshotVerdict(roles, leaf, roles.authority.takenAt).allowed) {
      return null;
    }
  }
  if (
    request.organizationScope &&
    !scopeCoversOrganization(request.organizationScope, leaf)
  ) {
    return null;
  }
  return {
    ...identity,
    scope: { kind: 'SCHOOL', tenant_id: tenantId, leaf_school_id: leaf },
  };
}

function translateDependencies(
  entry: CatalogueEntry,
  operationIdOf: ReadonlyMap<string, string>,
): string[] | null {
  const translated: string[] = [];
  for (const dependency of entry.dependencies) {
    const operationId = operationIdOf.get(dependency);
    if (!operationId) return null;
    translated.push(operationId);
  }
  return new Set(translated).size === translated.length ? translated : null;
}

/**
 * Build the installed registry for the running process. Every handler must
 * resolve to exactly one compiled binding that exactly one declared catalogue
 * entry names; anything ambiguous, unknown or unmappable is simply absent, so
 * `resolveExecutionBoundary` keeps refusing it.
 */
type CompiledHandler = (...args: never[]) => unknown;

export function buildExecutionRegistry(
  entries: readonly CatalogueEntry[],
  controllers: readonly DiscoveredController[],
  /** The running deployment-target key; null declares none of the three. */
  publicationKey: string | null = null,
  operators: PlatformOperatorIdentity | null = null,
): ExecutionBoundaryRegistry {
  const operationIdOf = new Map<string, string>();
  const byBinding = new Map<string, CatalogueEntry[]>();
  for (const entry of entries) {
    operationIdOf.set(
      entry.catalogue_operation_id,
      executionOperationId(entry.binding),
    );
    const prePrincipal = PRE_PRINCIPAL_OPERATION_IDS.has(
      entry.catalogue_operation_id,
    );
    const platformInvitation =
      platformInvitationEntry(entry) ||
      platformActivationEntry(entry) ||
      firstSchoolPlatformEntry(entry) ||
      platformOperatorEntry(entry);
    const controlPlane = isControlPlaneExecution(entry);
    if ((prePrincipal || controlPlane || platformInvitation) && !publicationKey)
      continue;
    if (
      !prePrincipal &&
      !controlPlane &&
      !schoolElevationEntry(entry) &&
      !HTTP_OPERATION_CLASSES.has(entry.operation_class)
    )
      continue;
    if (
      !prePrincipal &&
      !controlPlane &&
      !platformInvitation &&
      scopeKindOf(entry) === null
    )
      continue;
    const existing = byBinding.get(entry.binding);
    if (existing) existing.push(entry);
    else byBinding.set(entry.binding, [entry]);
  }
  const definitions = new Map<CompiledHandler, ExecutionBoundaryDefinition>();
  for (const controller of controllers) {
    for (const handler of controller.handlers) {
      if (typeof handler !== 'function') continue;
      const bindings = handlerBindings(controller.metatype, handler);
      if (bindings.length !== 1) continue;
      const matches = byBinding.get(bindings[0]);
      if (!matches || matches.length !== 1) continue;
      const entry = matches[0];
      const scopeKind = scopeKindOf(entry);
      const dependencies = translateDependencies(entry, operationIdOf);
      if (dependencies === null) continue;
      if (firstSchoolPlatformEntry(entry)) {
        if (publicationKey)
          definitions.set(
            handler as CompiledHandler,
            firstSchoolPlatformDefinition(entry, dependencies, publicationKey),
          );
        continue;
      }
      if (platformOperatorEntry(entry)) {
        if (publicationKey)
          definitions.set(
            handler as CompiledHandler,
            platformOperatorDefinition(
              entry,
              dependencies,
              publicationKey,
              operators,
            ),
          );
        continue;
      }
      if (platformInvitationEntry(entry) || platformActivationEntry(entry)) {
        if (publicationKey)
          definitions.set(
            handler as CompiledHandler,
            platformInvitationDefinition(
              executionOperationId(entry.binding),
              dependencies,
              publicationKey,
            ),
          );
        continue;
      }
      if (isControlPlaneExecution(entry)) {
        if (publicationKey)
          definitions.set(
            handler as CompiledHandler,
            controlPlaneDefinition(entry, dependencies, publicationKey),
          );
        continue;
      }
      if (PRE_PRINCIPAL_OPERATION_IDS.has(entry.catalogue_operation_id)) {
        if (publicationKey)
          definitions.set(
            handler as CompiledHandler,
            prePrincipalDefinition(
              executionOperationId(entry.binding),
              dependencies,
              publicationKey,
            ),
          );
        continue;
      }
      if (scopeKind === null) continue;
      definitions.set(handler as CompiledHandler, {
        operation_id: executionOperationId(entry.binding),
        kind: 'HTTP',
        scope_kind: scopeKind,
        authentication: 'USER',
        dependencies,
        resolve: (input: object) => {
          const resolveAttested = () =>
            resolveAttestedHttpIdentity(
              scopeKind,
              input,
              executionOperationId(entry.binding),
              controller.metatype,
              handler,
            );
          return Promise.resolve(
            entry.operation_class === 'AUTHENTICATION_BFF'
              ? resolveBffSessionExecution(input, resolveAttested)
              : resolveAttested(),
          );
        },
      });
    }
  }
  return { definitions };
}

/** What the boot path installs: the typed catalogue and this build's handlers. */
export interface ExecutionRegistryWiring {
  readonly entries: readonly CatalogueEntry[];
  readonly controllers: () => readonly DiscoveredController[];
  /** Absent, every platform-operator route stays refused. */
  readonly operators?: PlatformOperatorIdentity;
}

/**
 * Lazily attach the registry to an installed boot source. Definitions are
 * built on first use, after Nest has registered every controller, and are
 * absent while the boot source is uninstalled: no boot authority, no
 * executable declarations.
 */
export function installExecutionRegistry(
  source: ReleaseAuthorityBootSource,
  entries: readonly CatalogueEntry[],
  controllers: () => readonly DiscoveredController[],
  operators: PlatformOperatorIdentity | null = null,
): void {
  if (source.policy_bytes === null) return;
  let built: ExecutionBoundaryRegistry | null = null;
  Object.defineProperty(source, 'execution', {
    configurable: true,
    enumerable: true,
    get: () =>
      (built ??= buildExecutionRegistry(
        entries,
        controllers(),
        source.target ? deploymentTargetKey(source.target) : null,
        operators,
      )),
  });
}
