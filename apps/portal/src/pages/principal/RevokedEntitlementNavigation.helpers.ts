import { type AccessDecision } from "./accessCapabilities";
import type { EntitledAction } from "./RevokedEntitlementNavigation";

/** Keeps only actions the server allowed; a missing decision is a denial. */
export function filterEntitledActions(
  actions: readonly EntitledAction[],
  decisions: Record<string, AccessDecision | undefined>,
): EntitledAction[] {
  return actions.filter((a) => decisions[a.operationId]?.allowed === true);
}
