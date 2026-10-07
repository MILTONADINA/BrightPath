import type { ReactNode } from "react";
import { isBffWebSessionMode } from "@/lib/auth/web-session/mode";
import { CeremonyUnavailable } from "./CeremonyUnavailable";
import type { RefusedCeremony } from "./ceremony-unavailable.copy";

interface RefusedInWebSessionProps {
  ceremony: RefusedCeremony;
  children: ReactNode;
}

/**
 * INV-SEC-028 / INV-SEC-030: a screen whose only job is a ceremony the web
 * session does not offer (signup, OAuth). In web-session mode it shows the one
 * fixed explanation INSTEAD of the screen, so no request is attempted and no
 * provider error reaches the person; legacy mode renders the screen unchanged.
 */
export function RefusedInWebSession({ ceremony, children }: RefusedInWebSessionProps) {
  return isBffWebSessionMode() ? <CeremonyUnavailable ceremony={ceremony} /> : <>{children}</>;
}
