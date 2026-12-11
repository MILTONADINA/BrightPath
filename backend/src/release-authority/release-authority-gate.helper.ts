/**
 * ADR-007 sections 6-7 (INV-AUTHZ-043): pure pieces of the runtime operation
 * gate. The catalogue operation id is derived from the invoked handler's
 * route, never from a request field; the selection context at the global
 * ingress is built from trusted deployment state only.
 */
import type { BootObservation } from './boot-policy-verifier.helper';
import type { SelectionContext } from './profile-selector.helper';
import type {
  ArtifactBuildObservation,
  DeploymentTarget,
  ProfileAdmissionContract,
} from './release-authority.types';
import type { ExecutionBoundaryRegistry } from './release-authority-execution-boundary.helper';

export const RELEASE_AUTHORITY_GATE = Symbol('RELEASE_AUTHORITY_GATE');
export const RELEASE_AUTHORITY_BOOT = Symbol('RELEASE_AUTHORITY_BOOT');

/** Request property carrying the admission generation to the first-byte recheck. */
export const RELEASE_AUTHORITY_ADMISSION = 'releaseAuthorityAdmission';

/**
 * Stage-two denial reason: no execution identity could be resolved from the
 * installed adapters and current durable relationships, so the handler has no
 * admitted execution envelope. It is recorded in place of the stage-one
 * COHORT_UNRESOLVED of the provisional admission, which must never mask it.
 */
export const EXECUTION_IDENTITY_UNRESOLVED = 'EXECUTION_IDENTITY_UNRESOLVED';

export interface ReleaseAuthorityAdmission {
  target_key: string;
  /** null while the cohort is pending post-authentication resolution (F8). */
  manifest_digest: string | null;
  generation: bigint;
  operation_id: string;
  /** Declared stream bound for this operation, if the manifest has one (F7). */
  stream_bound: { max_bytes: number; chunk_bytes: number } | null;
}

/**
 * Review F7: a handler that takes @Res()/@Next() writes the response itself,
 * so the fence interceptor cannot recheck before its first byte. Read from
 * Nest's route-argument metadata (RouteParamtypes RESPONSE=1, NEXT=2).
 */
export function usesRawResponse(
  controller: object | undefined,
  handler: { readonly name: string } | undefined,
): boolean {
  if (!controller || !handler) return false;
  const args = (Reflect.getMetadata(
    '__routeArguments__',
    controller,
    handler.name,
  ) ?? {}) as Record<string, unknown>;
  return Object.keys(args).some(
    (k) => k.startsWith('1:') || k.startsWith('2:'),
  );
}

/**
 * Everything the gate trusts about this deployment, supplied through the
 * owner-controlled boot path (never a request, never a manifest).
 */
export interface ReleaseAuthorityBootSource {
  observed_build?: ArtifactBuildObservation;
  profile_contract?: ProfileAdmissionContract;
  execution?: ExecutionBoundaryRegistry;
  policy_bytes: string | null;
  anchor_digest: string | null;
  observation: BootObservation | null;
  catalogue: { digest: string; ids: ReadonlySet<string> } | null;
  target: DeploymentTarget | null;
  /** Digest of the admitted artifact manifest for the running build (review F3). */
  artifact_manifest_digest: string | null;
}

/**
 * Production boot source: no boot policy is installed. Installing one is the
 * owner key ceremony (OWNER-RELEASE-001 item 6) through a new protected
 * boot-policy version; until then every product operation is denied. There
 * is deliberately no environment switch that supplies a policy.
 */
export function uninstalledBootSource(
  env: Readonly<Record<string, string | undefined>> = process.env,
): ReleaseAuthorityBootSource {
  return {
    policy_bytes: null,
    anchor_digest: null,
    observation: null,
    catalogue: null,
    target: deploymentTargetFromEnvironment(env),
    artifact_manifest_digest: null,
  };
}

const IDENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

/**
 * Host-neutral deployment-target identity (OWNER-RELEASE-001; ADR-009). On
 * Vercel: the platform-set project id and environment. Self-hosted: the
 * instance id and release environment provisioned with the instance. Either
 * value missing or malformed yields null, which no boot policy binds.
 */
export function deploymentTargetFromEnvironment(
  env: Readonly<Record<string, string | undefined>>,
): DeploymentTarget | null {
  const onVercel = env.VERCEL === '1' || env.VERCEL_ENV !== undefined;
  if (onVercel) {
    const project = env.VERCEL_PROJECT_ID ?? '';
    const environment = env.VERCEL_ENV ?? '';
    return IDENT.test(project) && IDENT.test(environment)
      ? { kind: 'VERCEL', project_id: project, environment }
      : null;
  }
  const instance = env.BRIGHTPATH_SELF_HOSTED_INSTANCE_ID ?? '';
  const environment = env.BRIGHTPATH_RELEASE_ENVIRONMENT ?? '';
  return IDENT.test(instance) && IDENT.test(environment)
    ? { kind: 'SELF_HOSTED', instance_id: instance, environment }
    : null;
}

/** `backend:<METHOD> <route template>` exactly as the build catalogue names it. */
export function catalogueOperationIdForRoute(
  method: unknown,
  routePath: unknown,
): string | null {
  if (typeof method !== 'string' || typeof routePath !== 'string') return null;
  if (!/^[A-Z]+$/.test(method) || !routePath.startsWith('/')) return null;
  return `backend:${method} ${routePath}`;
}

/**
 * The selection context at the global ingress. The request is accepted only
 * to make explicit that nothing in it is read: headers, query, body, token
 * claims and paths cannot choose or widen a profile. The actor's durable
 * scope is not known before authentication, so the cohort is UNRESOLVED.
 */
export function selectionContextAtIngress(
  targetKey: string,
  now: Date,
  _request: unknown,
): SelectionContext {
  return { target_key: targetKey, cohort: { kind: 'UNRESOLVED' }, now };
}
