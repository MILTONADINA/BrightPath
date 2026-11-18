/**
 * Runtime release environment selector (feature 08 FR-005/FR-006). Read from
 * the deployment's own environment, never from a request. When it is not set,
 * the sentinel matches no manifest, so nothing is admitted (fail closed).
 */
export const UNCONFIGURED_RELEASE_ENVIRONMENT = '__unconfigured__';

const ENVIRONMENT_NAME = /^[a-z][a-z0-9-]{0,63}$/;

export function releaseEnvironment(
  env: NodeJS.ProcessEnv = process.env,
): string {
  const value = env.BRIGHTPATH_RELEASE_ENVIRONMENT?.trim() ?? '';
  return ENVIRONMENT_NAME.test(value)
    ? value
    : UNCONFIGURED_RELEASE_ENVIRONMENT;
}
