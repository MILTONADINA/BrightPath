/**
 * ADR-007 §2 (keys registered for exactly one environment) and TRUST-R2 item 4
 * (disposable keys trusted by no production or pilot boot policy): the
 * practice-stack namespace. A local Docker "practice" stack may boot the
 * production-format loader with throwaway keys as evidence that never
 * satisfies RELEASE-AUTH-AC-012. Practice material is recognisable by name and
 * is refused everywhere except a stack explicitly marked as practice:
 *
 *  - practice material is a boot policy that names any key id, key-registry
 *    root, recovery root or deployment-target environment starting with
 *    `practice-`; such a policy must be practice throughout (every key id, both
 *    roots and every target), and every target must be SELF_HOSTED;
 *  - it is accepted only when the runtime carries the exact marker
 *    BRIGHTPATH_RELEASE_PRACTICE_STACK=practice-evidence-only-never-ac-012, is
 *    not on Vercel and observes a practice target environment;
 *  - a runtime carrying the marker refuses every non-practice policy, so the
 *    marker can never be used to boot real material.
 *
 * Refusals only: nothing here can admit, widen or install anything.
 */
import type { BootPolicy, DeploymentTarget } from './release-authority.types';

export const PRACTICE_PREFIX = 'practice-';
export const PRACTICE_STACK_MARKER = 'BRIGHTPATH_RELEASE_PRACTICE_STACK';
export const PRACTICE_STACK_MARKER_VALUE =
  'practice-evidence-only-never-ac-012';

type Env = Readonly<Record<string, string | undefined>>;

const isPractice = (value: string): boolean =>
  value.startsWith(PRACTICE_PREFIX);

function targetIsPractice(target: DeploymentTarget | null): boolean {
  return (
    target !== null &&
    target.kind === 'SELF_HOSTED' &&
    isPractice(target.environment)
  );
}

/** Called only on a policy `verifyBootPolicy` accepted (keys and targets non-empty, well formed). */
function policyNames(policy: BootPolicy): {
  any: boolean;
  all: boolean;
} {
  const names = [
    ...policy.keys.map((k) => k.key_id),
    policy.key_registry_root,
    policy.recovery_root,
  ];
  const targets = policy.deployment_targets;
  const any =
    names.some(isPractice) || targets.some((t) => isPractice(t.environment));
  const all = names.every(isPractice) && targets.every(targetIsPractice);
  return { any, all };
}

/** True only for the exact marker value; any other value is itself refused below. */
export const practiceStackMarked = (env: Env): boolean =>
  env[PRACTICE_STACK_MARKER] === PRACTICE_STACK_MARKER_VALUE;

/** Typed refusals for a verified boot policy and the observed target. */
export function practiceStackFindings(
  policy: BootPolicy,
  observed: DeploymentTarget | null,
  env: Env,
): string[] {
  const marker = env[PRACTICE_STACK_MARKER];
  const marked = practiceStackMarked(env);
  const hosted = env.VERCEL === '1' || env.VERCEL_ENV !== undefined;
  const names = policyNames(policy);
  const findings: string[] = [];
  if (marker !== undefined && !marked)
    findings.push('PRACTICE_STACK_MARKER_INVALID');
  if (marked && (hosted || !targetIsPractice(observed)))
    findings.push('PRACTICE_STACK_MARKER_OUTSIDE_PRACTICE_TARGET');
  if (marked && !names.any)
    findings.push('PRACTICE_STACK_REFUSES_NON_PRACTICE_POLICY');
  if (names.any && !names.all) findings.push('PRACTICE_POLICY_MIXED');
  if (names.any && !marked) findings.push('PRACTICE_STACK_NOT_MARKED');
  return findings;
}
