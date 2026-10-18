export const NO_SERVICE_WORKER_MESSAGE =
  'NOT VERIFIED: no service worker was registered in the general portal E2E ' +
  'lane, which deliberately disables PWA generation. Gate [40] separately ' +
  'builds the PWA and requires its offline cache proof with ' +
  'E2E_REQUIRE_SERVICE_WORKER=true.';

export type OfflineCoverageDecision = 'verify' | 'skip';

export function decideOfflineCoverage(
  registrationFound: boolean,
  serviceWorkerRequired: boolean
): OfflineCoverageDecision {
  if (registrationFound) return 'verify';
  if (serviceWorkerRequired) throw new Error(NO_SERVICE_WORKER_MESSAGE);
  return 'skip';
}
