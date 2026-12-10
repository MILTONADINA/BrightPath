import { unregisteredRouteRefusal } from '../../../release-catalogue/adr007-unregistered-route.helper';

/** Compiled function identities, never invoked or selected by request strings. */
export function systemEmailTransportBoundary(): never {
  throw unregisteredRouteRefusal();
}
export function systemEmailSetupBoundary(): never {
  throw unregisteredRouteRefusal();
}
export function systemEmailRecoveryBoundary(): never {
  throw unregisteredRouteRefusal();
}
export function systemEmailVerificationBoundary(): never {
  throw unregisteredRouteRefusal();
}

/** Only the first-school children have production definitions. */
export const COMPILED_SYSTEM_EMAIL_BINDINGS = Object.freeze([
  { handler: systemEmailSetupBoundary, binding: 'child:systemEmailSetupBoundary' },
  { handler: systemEmailTransportBoundary, binding: 'child:systemEmailTransportBoundary' },
]);
