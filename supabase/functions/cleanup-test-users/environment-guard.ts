// INV-SEC-037: destructive development utilities run only when the deployment
// carries the explicit non-production flag ENVIRONMENT=development. Anything
// else -- unset, a different value, or an environment read that throws -- is a
// refusal, so a missing variable can never enable deletion.

export const CLEANUP_ENVIRONMENT_VARIABLE = "ENVIRONMENT";
export const CLEANUP_ENABLED_VALUE = "development";

export type EnvironmentReader = (name: string) => string | undefined;

export function isCleanupEnvironmentEnabled(
  read: EnvironmentReader = (name) => Deno.env.get(name),
): boolean {
  try {
    return read(CLEANUP_ENVIRONMENT_VARIABLE) === CLEANUP_ENABLED_VALUE;
  } catch {
    return false;
  }
}
