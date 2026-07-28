export const NO_SERVICE_WORKER_MESSAGE =
  'NOT VERIFIED: no service worker was registered. The default E2E server is ' +
  'Vite dev; clean CI sets VITE_ENABLE_PWA=false and VitePWA dev workers are ' +
  'disabled. Run against a production preview with ' +
  'E2E_REQUIRE_SERVICE_WORKER=true to make offline caching mandatory.';

export type OfflineCoverageDecision = 'verify' | 'skip';

export function decideOfflineCoverage(
  registrationFound: boolean,
  serviceWorkerRequired: boolean,
): OfflineCoverageDecision {
  if (registrationFound) return 'verify';
  if (serviceWorkerRequired) throw new Error(NO_SERVICE_WORKER_MESSAGE);
  return 'skip';
}
