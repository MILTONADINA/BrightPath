/** ADR-007 §§6–7: installed adapters, never caller-selected operation/scope. */
import type { CredentialChannel } from '../auth/web-credentials/credential-channel';
import { deriveCredentialChannel } from '../auth/web-credentials/credential-channel';
import {
  isReleaseRestrictedRuntime,
  releaseAuthorityUnavailable,
} from '../common/guards/release-admission.guard';
import { storedProfileStillTrusted } from './manifest-admission.helper';
import { canonicalJson } from './release-authority-canonical.helper';
import type { BootTrust } from './release-authority-trust.helper';
import type {
  ProfileManifestBody,
  SelectableManifest,
  TaggedProfileScope,
} from './release-authority.types';

export type ExecutionBoundaryKind =
  'HTTP' | 'JOB' | 'CALLBACK' | 'CHILD_EFFECT' | 'BYTE';
/** Runtime-only scope; signed profiles keep their existing three scope kinds. */
export type ExecutionScope =
  TaggedProfileScope | { kind: 'CONTROL_PLANE'; target_key: string };
export interface ExecutionIdentity {
  /** Resolved from current durable authorization/resource relationships on EVERY call. */
  scope: ExecutionScope;
  surface_channel: ProfileManifestBody['surface_channel'];
  authentication: 'PUBLIC' | 'USER' | 'MACHINE' | 'PROVIDER';
  /** Current authorization, entitlement, quota, elevation and policy checks. */
  checks: 'PERMITTED';
  intent_id?: string;
  effect_id?: string;
}
export interface ExecutionBoundaryDefinition {
  operation_id: string;
  kind: ExecutionBoundaryKind;
  scope_kind: ExecutionScope['kind'];
  authentication: ExecutionIdentity['authentication'];
  /** Trusted catalogue transitive dependency closure, including explicit empty lists. */
  dependencies: readonly string[];
  /** Authenticators and durable resource resolvers are installed by the boot path. */
  resolve(input: object): Promise<ExecutionIdentity | null>;
}
/**
 * Handler/job function identity: a key, never invoked here. Nest types
 * `ExecutionContext.getHandler()` as the bare function type, so the HTTP path
 * can only supply a callable function, not a narrower call signature.
 */
export type ExecutionHandler = CallableFunction;
/** A compiled job/worker function, as its own callers declare it. */
export type CompiledExecutionHandler = (...args: never[]) => unknown;
export interface ExecutionBoundaryRegistry {
  /** Actual handler/job function identity, not an operation id from the input. */
  definitions: ReadonlyMap<ExecutionHandler, ExecutionBoundaryDefinition>;
}
export interface ResolvedExecution {
  definition: ExecutionBoundaryDefinition;
  identity: ExecutionIdentity;
  channel: CredentialChannel | null;
}
const refuse = (): never => {
  throw releaseAuthorityUnavailable();
};

/** Existing workers without a principal/registry stay disabled, even if their
 * parent HTTP operation is admitted. Never manufacture identity from payload. */
export async function refuseUnmodelledExecution(
  handler: CompiledExecutionHandler,
  input: object,
): Promise<void> {
  if (isReleaseRestrictedRuntime(process.env))
    await resolveExecutionBoundary(undefined, handler, input);
}

export async function resolveExecutionBoundary(
  registry: ExecutionBoundaryRegistry | undefined,
  handler: ExecutionHandler,
  input: object & { user?: unknown },
): Promise<ResolvedExecution> {
  const definition = registry?.definitions.get(handler);
  if (!definition) return refuse();
  // Workers have no authenticator-stamped USER principal model yet. Payload
  // fields (including user and credential_channel) never establish a channel.
  if (definition.kind !== 'HTTP' && definition.authentication === 'USER')
    return refuse();
  // No provider cryptographic/effect-mapping or byte exposure adapter is installed
  // by this package. A resolver declaration cannot stand in for that evidence.
  if (
    !['HTTP', 'JOB', 'CHILD_EFFECT'].includes(definition.kind) ||
    !['PUBLIC', 'USER', 'MACHINE'].includes(definition.authentication)
  )
    return refuse();
  if (
    !Array.isArray(definition.dependencies) ||
    definition.dependencies.some((id) => typeof id !== 'string' || !id) ||
    new Set(definition.dependencies).size !== definition.dependencies.length
  )
    return refuse();
  let identity: ExecutionIdentity | null;
  try {
    identity = await definition.resolve(input);
  } catch {
    return refuse();
  }
  if (
    !identity ||
    identity.checks !== 'PERMITTED' ||
    identity.authentication !== definition.authentication ||
    !validScope(identity.scope) ||
    identity.scope.kind !== definition.scope_kind ||
    !identity.surface_channel?.surface ||
    !identity.surface_channel.channel
  )
    return refuse();
  if (
    (definition.kind === 'JOB' || definition.kind === 'CHILD_EFFECT') &&
    (!identity.intent_id || !identity.effect_id)
  )
    return refuse();
  const channel =
    definition.authentication === 'USER'
      ? deriveCredentialChannel(input)
      : null;
  if (definition.authentication === 'USER' && !channel) return refuse();
  return {
    definition,
    identity: {
      ...identity,
      scope: { ...identity.scope },
      surface_channel: { ...identity.surface_channel },
    },
    channel,
  };
}

function validScope(scope: ExecutionScope): boolean {
  if (!scope) return false;
  switch (scope.kind) {
    case 'CONTROL_PLANE':
      return (
        typeof scope.target_key === 'string' && scope.target_key.length > 0
      );
    case 'PUBLICATION':
      return (
        typeof scope.publication_id === 'string' &&
        scope.publication_id.length > 0
      );
    case 'TENANT':
      return typeof scope.tenant_id === 'string' && scope.tenant_id.length > 0;
    case 'SCHOOL':
      return (
        typeof scope.tenant_id === 'string' &&
        scope.tenant_id.length > 0 &&
        typeof scope.leaf_school_id === 'string' &&
        scope.leaf_school_id.length > 0
      );
    default:
      return false;
  }
}

/** Filter scope BEFORE selecting; unrelated profiles neither overlap nor grant fallback. */
export function executionProfiles(
  manifests: readonly SelectableManifest[],
  trust: BootTrust,
  execution: ResolvedExecution,
): SelectableManifest[] {
  const scope = execution.identity.scope;
  // Amendment 4 adds no signed profile scope: the target's publication profile
  // names the exact control operation, while execution remains CONTROL_PLANE.
  const profileScope: TaggedProfileScope =
    scope.kind === 'CONTROL_PLANE'
      ? { kind: 'PUBLICATION', publication_id: scope.target_key }
      : scope;
  return manifests.filter((manifest) => {
    const body = storedProfileStillTrusted(
      manifest.manifest_bytes,
      manifest.manifest_digest,
      trust.policy,
    );
    return (
      body !== null &&
      canonicalJson(body.scope) === canonicalJson(profileScope) &&
      canonicalJson(body.surface_channel) ===
        canonicalJson(execution.identity.surface_channel)
    );
  });
}

export function assertExecutionEnabled(
  manifest: SelectableManifest,
  trust: BootTrust,
  execution: ResolvedExecution,
): void {
  const body = storedProfileStillTrusted(
    manifest.manifest_bytes,
    manifest.manifest_digest,
    trust.policy,
  );
  if (!body) return refuse();
  const { operation_id, dependencies } = execution.definition;
  // The installed catalogue, not the caller or the profile's dependency claims,
  // determines which reached operations must be enabled.
  if (
    ![operation_id, ...dependencies].every((id) =>
      body.enabled_operations.includes(id),
    )
  )
    return refuse();
  if (
    execution.identity.authentication === 'USER' &&
    (!execution.channel ||
      !body.credential_channels[operation_id]?.includes(execution.channel))
  )
    return refuse();
}
