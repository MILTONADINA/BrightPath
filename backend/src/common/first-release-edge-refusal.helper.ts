/** CTO-EDGE-V1-001: no hosted first-release operation may depend on an Edge Function. */
import { isReleaseRestrictedRuntime } from './guards/release-admission.guard';
import { unregisteredRouteRefusal } from '../release-catalogue/adr007-unregistered-route.helper';

export function refuseFirstReleaseEdgeOperation(
  env: Readonly<Record<string, string | undefined>> = process.env,
): void {
  if (isReleaseRestrictedRuntime(env)) throw unregisteredRouteRefusal();
}
