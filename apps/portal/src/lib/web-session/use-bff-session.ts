import { useSyncExternalStore } from "react";
import { getBffSessionClient, type BffSessionClient } from "./bff-session-client";
import type { BffSessionState } from "./bff-session-types";

/** React view of the BFF session state (unknown/anonymous/authenticated/...). */
export function useBffSessionState(client: BffSessionClient = getBffSessionClient()): BffSessionState {
  return useSyncExternalStore(client.subscribe, client.getState, client.getState);
}
