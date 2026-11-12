/**
 * Deployment identity reported by GET /health/detailed. Extracted from
 * health.controller.ts to keep the controller under its 150-line cap.
 */
const GIT_SHA_PATTERN = /^[0-9a-f]{40}$/i;

export function deploymentIdentity(): {
  version: string;
  provider: 'vercel' | 'local';
  valid: boolean;
} {
  const candidate = process.env.VERCEL_GIT_COMMIT_SHA?.trim();
  const onVercel =
    process.env.VERCEL === '1' ||
    process.env.VERCEL_ENV !== undefined ||
    candidate !== undefined;
  const commitSha =
    candidate && GIT_SHA_PATTERN.test(candidate)
      ? candidate.toLowerCase()
      : undefined;
  return {
    version: commitSha ?? process.env.npm_package_version?.trim() ?? 'unknown',
    provider: onVercel ? 'vercel' : 'local',
    valid: !onVercel || commitSha !== undefined,
  };
}

/** Health and production-validation endpoints. */
